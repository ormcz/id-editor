import { deepEqual } from 'fast-equals';
import { clamp } from 'es-toolkit/compat';
import { select as d3_select } from 'd3';

import { geoScaleToZoom } from '../geo';
import { osmIdManager } from '../osm';
import { svgPointTransform } from './helpers';
import { svgTagClasses } from './tag_classes';
import { presetManager } from '../presets';
import { getRadiiInPixels } from '../core';
import { textWidth, isAddressPoint } from './labels';

export function svgPoints(projection, context) {
    var _currSelected = new Set();
    var _prevSelected = new Set();

    function markerPath(selection, klass) {
        selection
            .attr('class', klass)
            .attr('transform', d => isAddressPoint(d.tags)
                ? `translate(-${addressShieldWidth(d, selection)/2}, -8)`
                : 'translate(-8, -23)')
            .attr('d', d => {
                if (!isAddressPoint(d.tags)) {
                    return 'M 17,8 C 17,13 11,21 8.5,23.5 C 6,21 0,13 0,8 C 0,4 4,-0.5 8.5,-0.5 C 13,-0.5 17,4 17,8 z';
                }
                const w = addressShieldWidth(d, selection);
                return `M ${w-3.5} 0 a 3.5 3.5 0 0 0 3.5 3.5 l 0 9 a 3.5 3.5 0 0 0 -3.5 3.5 l -${w-7} 0 a 3.5 3.5 0 0 0 -3.5 -3.5 l 0 -9 a 3.5 3.5 0 0 0 3.5 -3.5 z`;
            });
    }

    function sortY(a, b) {
        return b.loc[1] - a.loc[1];
    }

    // all railway=signal points share one generic icon in the pin itself,
    // regardless of which specific signal preset matches - same convention as
    // vertices.js, so the preset's own distinctive icon is reserved for the
    // signal icon overlay (when enabled) instead of being crammed into the
    // fixed-size pin icon box
    function getIcon(entity, graph) {
        if (entity.tags.railway === 'signal') return 'temaki-railway_signals';
        var preset = presetManager.match(entity, graph);
        return preset && preset.icon;
    }

    // every icon that should currently be shown for a railway=signal point,
    // in priority order - empty if it's not a signal or matched just the
    // generic fallback preset (nothing distinctive to show)
    function getDistinctiveSignalIcons(entity, graph) {
        if (entity.tags.railway !== 'signal') return [];
        var icons = presetManager.match(entity, graph).iconStack(entity.tags);
        return icons.length === 1 && icons[0] === 'temaki-railway_signals' ? [] : icons;
    }

    // look up a sprite symbol's own authored size from its viewBox, so the
    // signal icon overlay can render each icon at its real relative size
    // instead of forcing every icon into the same square (mirrors vertices.js)
    function getIconSize(iconId, cache) {
        if (iconId in cache) return cache[iconId];

        var size = null;
        var symbol = document.getElementById(iconId);
        var viewBox = symbol && symbol.getAttribute('viewBox');
        if (viewBox) {
            var parts = viewBox.trim().split(/\s+/).map(Number);
            if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
                size = { width: parts[2], height: parts[3] };
            }
        }

        cache[iconId] = size;
        return size;
    }

    // the numbered speed-sign icons (iD-ormcz-signal-speed-<set>-<value>)
    // each crop their own bounding box tightly around that value's digits -
    // a 2-digit number's board can come out a few px shorter than a 3-digit
    // one, even though the real sign is a fixed physical size. Rendering
    // each at its own exact size (above) is still correct (no stretching),
    // but RESERVING stack space by that same exact size would make the
    // whole stack visibly jump/overlap whenever a value's digit count
    // changes - so space is reserved using the largest variant found
    // anywhere in that icon's set instead (mirrors vertices.js).
    function iconSetKey(iconId) {
        return iconId.replace(/-(?:\d+|unknown|end)$/, '');
    }

    function getIconSetMaxHeight(iconId, cache) {
        var setKey = iconSetKey(iconId);
        if (setKey in cache) return cache[setKey];

        var maxHeight = null;
        document.querySelectorAll('symbol[id^="iD-ormcz-signal-speed-"]').forEach(function(symbol) {
            if (iconSetKey(symbol.id) !== setKey) return;
            var viewBox = symbol.getAttribute('viewBox');
            if (!viewBox) return;
            var parts = viewBox.trim().split(/\s+/).map(Number);
            if (parts.length === 4 && parts[3] > 0) {
                maxHeight = Math.max(maxHeight || 0, parts[3]);
            }
        });

        cache[setKey] = maxHeight;
        return maxHeight;
    }

    function addressShieldWidth(d, selection) {
        const width = textWidth(d.tags['addr:housenumber'] || d.tags['addr:housename'] || '', 10, selection.node().parentElement);
        return clamp(width, 10, 34) + 8;
    };

    // Avoid exit/enter if we're just moving stuff around.
    // The node will get a new version but we only need to run the update selection.
    function fastEntityKey(d) {
        const mode = context.mode();
        const isMoving = mode && /^(add|draw|drag|move|rotate)/.test(mode.id);
        return isMoving ? d.id : osmIdManager.key(d);
    }


    function drawTargets(selection, graph, entities, filter) {
        var fillClass = context.getDebug('target') ? 'pink ' : 'nocolor ';
        var getTransform = svgPointTransform(projection).geojson;
        var activeID = context.activeID();
        var data = [];

        entities.forEach(function(node) {
            if (activeID === node.id) return;   // draw no target on the activeID

            data.push({
                type: 'Feature',
                id: node.id,
                properties: {
                    target: true,
                    entity: node,
                    isAddr: isAddressPoint(node.tags)
                },
                geometry: node.asGeoJSON()
            });
        });

        var targets = selection.selectAll('.point.target')
            .filter(d => filter(d.properties.entity))
            .data(data, d => fastEntityKey(d.properties.entity));

        // exit
        targets.exit()
            .remove();

        // enter/update
        targets.enter()
            .append('rect')
            .attr('x', d => d.properties.isAddr ? -addressShieldWidth(d.properties.entity, selection) / 2 : -10)
            .attr('y', d => d.properties.isAddr ? -8 : -26)
            .attr('width', d => d.properties.isAddr ? addressShieldWidth(d.properties.entity, selection) : 20)
            .attr('height', d => d.properties.isAddr ? 16 : 30)
            .attr('class', function(d) { return 'node point target ' + fillClass + d.id; })
            .merge(targets)
            .attr('transform', getTransform);
    }


    function drawPoints(selection, graph, entities, filter) {
        const selected = context.selectedIDs();
        var wireframe = context.surface().classed('fill-wireframe');
        var zoom = geoScaleToZoom(projection.scale());
        var base = context.history().base();
        var showSignalIcons = context.map().activeForceSignalIcons();
        var signalIconSizes = {};
        var signalIconSetHeights = {};

        // Points with a direction will render as vertices at higher zooms..
        function renderAsPoint(entity) {
            return entity.geometry(graph) === 'point' &&
                !(zoom >= 18 && entity.directions(graph, projection).length);
        }

        // All points will render as vertices in wireframe mode too..
        var points = wireframe ? [] : entities.filter(renderAsPoint);
        points.sort(sortY);


        var drawLayer = selection.selectAll('.layer-osm.points .points-group.points');
        var touchLayer = selection.selectAll('.layer-touch.points');

        // Draw points..
        var groups = drawLayer.selectAll('g.point')
            .filter(filter)
            .data(points, fastEntityKey);

        groups.exit()
            .remove();

        var enter = groups.enter()
            .append('g')
            .attr('class', function(d) { return 'node point ' + d.id; })
            .order();

        enter
            .append('path')
            .call(markerPath, 'shadow');

        enter.each(function(d) {
            if (isAddressPoint(d.tags)) return;
            d3_select(this)
            .append('ellipse')
            .attr('cx', 0.5)
            .attr('cy', 1)
            .attr('rx', 6.5)
            .attr('ry', 3)
            .attr('class', 'stroke');
        });

        enter
            .append('path')
            .call(markerPath, 'stroke');

        enter
            .append('use')
            .attr('class', 'icon');

        groups = groups
            .merge(enter)
            .attr('transform', svgPointTransform(projection))
            .classed('added', function(d) {
                return !base.entities[d.id]; // if it doesn't exist in the base graph, it's new
            })
            .classed('moved', function(d) {
                return base.entities[d.id] && !deepEqual(graph.entities[d.id].loc, base.entities[d.id].loc);
            })
            .classed('retagged', function(d) {
                return base.entities[d.id] && !deepEqual(graph.entities[d.id].tags, base.entities[d.id].tags);
            })
            .call(svgTagClasses());

        // Highlighted vertices with a radius/diameter get a circle
        const circles = groups
            .selectAll('.radius')
            .data((d) => selected.includes(d.id) ? getRadiiInPixels(d, projection) : []);

        circles.exit()
            .remove();

        circles.enter()
            .insert('circle', '.shadow')
            .attr('class', 'radius')
            .merge(circles)
            .attr('r', d => d);

        groups.select('.shadow');   // propagate bound data
        groups.select('.stroke');   // propagate bound data
        groups.select('.icon')      // propagate bound data
            .attr('xlink:href', function(entity) {
                var picon = getIcon(entity, graph);
                return picon ? '#' + picon : '';
            })
            .attr('width', '12px')
            .attr('height', '12px')
            .attr('transform', 'translate(-5.5, -20)');

        // Signal icon overlay - when the "Show Signal Icons" toggle is on, draw
        // every currently-present sign's own icon above the pin marker, stacked
        // vertically (topmost = highest priority, i.e. first in the preset's
        // iconStack order, closest to the pin = lowest priority), each at its
        // own native size (read from its viewBox), same as the equivalent
        // vertex overlay in vertices.js
        var signalIconOverlay = groups
            .selectAll('.signal-icon-overlay')
            .data(function(entity) {
                if (!showSignalIcons) return [];
                var icons = getDistinctiveSignalIcons(entity, graph);
                var items = new Array(icons.length);
                var yOffset = 25.5;
                for (var i = icons.length - 1; i >= 0; i--) {
                    var size = getIconSize(icons[i], signalIconSizes);
                    var reservedHeight = getIconSetMaxHeight(icons[i], signalIconSetHeights) || (size ? size.height : 12);
                    items[i] = { icon: icons[i], index: i, entity: entity, yOffset: yOffset };
                    yOffset += reservedHeight + 2;
                }
                return items;
            }, function(d) { return fastEntityKey(d.entity) + '-' + d.index; });

        signalIconOverlay.exit()
            .remove();

        signalIconOverlay.enter()
            .append('use')
            .attr('class', 'signal-icon-overlay');

        // update href/size/position for every overlay icon currently in the DOM
        // (entered just above, plus any already present from a prior update,
        // e.g. when a drag-merge changes the icon stack while reusing the <g>) -
        // the pin marker itself spans from y=0 (the point location) up to
        // y=-23.5 (its top), so the first (closest) icon's bottom edge sits 2px
        // above that
        groups.selectAll('.signal-icon-overlay')
            .each(function(d) {
                var size = getIconSize(d.icon, signalIconSizes);
                var w = size ? size.width : 12;
                var h = size ? size.height : 12;
                d3_select(this)
                    .attr('xlink:href', '#' + d.icon)
                    .attr('width', w)
                    .attr('height', h)
                    .attr('transform', 'translate(' + (0.5 - w / 2) + ', ' + (-d.yOffset - h) + ')');
            });


        // Draw touch targets..
        touchLayer
            .call(drawTargets, graph, points, filter);
    }

    // partial redraw - only update the selected items..
    drawPoints.drawSelected = (selection, graph) => {
        _prevSelected = _currSelected;
        _currSelected = new Set(context.selectedIDs());

        const ids = new Set([..._prevSelected, ..._currSelected]);
        const selectedEntities = [...ids]
            .map(id => graph.hasEntity(id))
            .filter(Boolean);

        drawPoints(selection, graph, selectedEntities, d => ids.has(d.id));
    };


    return drawPoints;
}
