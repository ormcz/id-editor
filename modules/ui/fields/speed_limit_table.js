import { dispatch as d3_dispatch } from 'd3-dispatch';
import { select as d3_select } from 'd3-selection';

import { uiCombobox } from '../combobox';
import { localizer } from '../../core/localizer';
import { utilGetSetValue, utilNoAuto, utilRebind } from '../../util';
import { likelyRawNumberFormat } from './input';

var NONE_VALUE = 'none';
var COLUMNS = ['speedLimit', 'distant'];
var METRIC_VALUES = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];

// A compact 3-column table (name / speed limit / distant limit) covering
// both speed-sign families (railway:signal:speed_limit and
// railway:signal:speed_limit_distant), one row per named sign variant
// (field.rows, in display/priority order) with up to one input per family
// column - a row with no cell for a column (e.g. "N s pruhy", which has no
// distant counterpart) just leaves that column blank.
//
// Entering a value atomically writes that cell's own <family>:<subtype>
// variant marker, <family>:<subtype>:speed, and <family>:<subtype>:form=sign,
// and keeps each family's top-level marker tag (field.families) present
// only while at least one cell in that family's column still has a value -
// same "atomic sibling tags" approach as directionalCombo/radioVariant,
// just with many rows sharing two families.
export function uiFieldSpeedLimitTable(field, context) {
    var dispatch = d3_dispatch('change');
    var inputs = {};  // "<rowIndex>-<column>" -> d3 selection, populated on render
    var formatFloat = localizer.floatFormatter(localizer.languageCode());
    var parseLocaleFloat = localizer.floatParser(localizer.languageCode());
    var rows = field.rows || [];
    var families = field.families || {};

    function comboValue(v) {
        var value = typeof v === 'number' ? formatFloat(v) : v;
        return { value: value, title: value };
    }

    // "none" is offered first for rows that accept it (NS), ahead of the
    // common round speed values
    function comboDataFor(cell) {
        var data = METRIC_VALUES.map(comboValue);
        return cell.allowNone ? [comboValue(NONE_VALUE)].concat(data) : data;
    }

    function cellBaseKey(column, cell) {
        return families[column].key + ':' + cell.subtype;
    }

    // does any OTHER row's cell in this column's family still have a speed
    // value in `tags`?
    function familyHasAnyValue(tags, column) {
        return rows.some(function(row) {
            var cell = row[column];
            return cell && !!tags[cellBaseKey(column, cell) + ':speed'];
        });
    }

    function speedLimitTable(selection) {
        var wrap = selection.selectAll('.form-field-input-wrap')
            .data([0]);

        wrap = wrap.enter()
            .append('div')
            .attr('class', 'form-field-input-wrap form-field-input-' + field.type)
            .merge(wrap);

        var table = wrap.selectAll('table.speed-limit-table')
            .data([0]);

        var tableEnter = table.enter()
            .append('table')
            .attr('class', 'speed-limit-table');

        var theadEnter = tableEnter.append('thead').append('tr');
        theadEnter.append('th').attr('class', 'speed-limit-table-name');
        theadEnter.append('th').text('Speed Limit');
        theadEnter.append('th').text('Distant Limit');
        tableEnter.append('tbody');

        table = table.merge(tableEnter);

        var tr = table.select('tbody').selectAll('tr')
            .data(rows);

        var trEnter = tr.enter()
            .append('tr');

        trEnter
            .append('td')
            .attr('class', 'speed-limit-table-name')
            .text(function(row) { return row.label; });

        COLUMNS.forEach(function(column) {
            trEnter
                .append('td')
                .each(function(row, i) {
                    var cell = row[column];
                    if (!cell) {
                        // no such sign in this family - make that visually
                        // obvious rather than leaving a blank-looking cell
                        d3_select(this)
                            .attr('class', 'speed-limit-table-na')
                            .text('—');
                        return;
                    }
                    var input = d3_select(this)
                        .append('input')
                        .attr('type', 'text')
                        .attr('data-column', column)
                        .attr('placeholder', cell.allowNone ? 'e.g. 120, or "none"' : '')
                        .call(utilNoAuto)
                        .call(uiCombobox(context, 'speedlimittable-' + column + '-' + i)
                            .data(comboDataFor(cell)));
                    inputs[i + '-' + column] = input;
                });
        });

        table.selectAll('input')
            .on('input', change(true))
            .on('change', change(false))
            .on('blur', change(false));
    }


    function change(onInput) {
        return function(d3_event, row) {
            var input = d3_select(this);
            var column = input.attr('data-column');
            var cell = row[column];
            if (!cell) return;

            var value = utilGetSetValue(input).trim();

            dispatch.call('change', this, function(tags) {
                var base = cellBaseKey(column, cell);
                var speedKey = base + ':speed';
                var formKey = base + ':form';

                if (!value) {
                    delete tags[base];
                    delete tags[speedKey];
                    delete tags[formKey];
                } else if (cell.allowNone && value.toLowerCase() === NONE_VALUE) {
                    tags[base] = cell.variantValue;
                    tags[speedKey] = NONE_VALUE;
                    tags[formKey] = 'sign';
                } else {
                    var rawValue = likelyRawNumberFormat.test(value)
                        ? parseFloat(value)
                        : parseLocaleFloat(value);
                    if (isNaN(rawValue)) rawValue = value;
                    tags[base] = cell.variantValue;
                    tags[speedKey] = onInput ? rawValue : context.cleanTagValue(rawValue);
                    tags[formKey] = 'sign';
                }

                var family = families[column];
                if (familyHasAnyValue(tags, column)) {
                    tags[family.key] = family.value;
                } else {
                    delete tags[family.key];
                }

                // the preset applies no tags of its own on selection (so it
                // can stay shown as the active preset, via iD's "weak
                // preset" rule, while the table is still empty) - this field
                // is what actually establishes the feature as a signal
                tags.railway = 'signal';

                return tags;
            }, onInput);
        };
    }


    speedLimitTable.tags = function(tags) {
        rows.forEach(function(row, i) {
            COLUMNS.forEach(function(column) {
                var cell = row[column];
                var input = inputs[i + '-' + column];
                if (!cell || !input || input.empty()) return;

                var base = cellBaseKey(column, cell);
                // a sibling row can share this same base key with a
                // different variantValue (e.g. the two alternate "fast"
                // rychlostnik signs) - only show a value here when this
                // row's own variant is the one actually present
                var variantMatches = !tags[base] || tags[base] === cell.variantValue;
                var rawValue = variantMatches ? tags[base + ':speed'] : undefined;
                var value = rawValue;
                var isMixed = Array.isArray(value);

                if (!isMixed) {
                    if (cell.allowNone && rawValue === NONE_VALUE) {
                        value = NONE_VALUE;
                    } else if (rawValue) {
                        value = parseInt(rawValue, 10);
                        value = isNaN(value) ? rawValue : formatFloat(value);
                    } else {
                        value = '';
                    }
                }

                utilGetSetValue(input, typeof value === 'string' ? value : '')
                    .classed('mixed', isMixed);
            });
        });
    };


    speedLimitTable.focus = function() {
        var first = inputs[Object.keys(inputs)[0]];
        if (first) first.node().focus();
    };


    speedLimitTable.entityIDs = function() {};


    return utilRebind(speedLimitTable, dispatch, 'on');
}
