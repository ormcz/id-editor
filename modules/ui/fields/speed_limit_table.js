import { dispatch as d3_dispatch } from 'd3-dispatch';
import { select as d3_select } from 'd3-selection';

import { uiCombobox } from '../combobox';
import { localizer } from '../../core/localizer';
import { utilGetSetValue, utilNoAuto, utilRebind } from '../../util';
import { likelyRawNumberFormat } from './input';

var NONE_VALUE = 'none';
var COLUMNS = ['speedLimit', 'distant'];

// A compact 3-column table (name / speed limit / distant limit) covering
// both speed-sign families (railway:signal:speed_limit and
// railway:signal:speed_limit_distant), one row per named sign variant
// (field.rows, in display/priority order) with up to one input per family
// column - a row with no cell for a column (e.g. "N s pruhy", which has no
// distant counterpart) just leaves that column blank.
//
// Entering a value atomically writes that cell's own <family>:<subtype>
// variant marker, <family>:<subtype>:speed, and <family>:<subtype>:form=sign,
// and whenever at least one value is present anywhere in the table, syncs
// every family's top-level marker tag (field.families) to match whether that
// column has a value (suppressing the sync when the table becomes empty so
// removing the last value keeps the current preset matched) - same "atomic
// sibling tags" approach as directionalCombo/radioVariant, just with many
// rows sharing two families.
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

    // the real signs' own displayable speed grid: rychlostníky step by 5,
    // předvěstníky (showing speed / 10) only step by 10 - matches the
    // numbered icon sets these same values resolve to via iconStack
    function speedValuesFor(column) {
        var step = column === 'distant' ? 10 : 5;
        var values = [];
        for (var v = 10; v <= 160; v += step) values.push(v);
        return values;
    }

    // "none" is offered first for rows that accept it (NS), ahead of the
    // speed values
    function comboDataFor(column, cell) {
        var data = speedValuesFor(column).map(comboValue);
        return cell.allowNone ? [comboValue(NONE_VALUE)].concat(data) : data;
    }

    function cellBaseKey(column, cell) {
        return families[column].key + ':' + cell.subtype;
    }

    // does any row's cell in this column's family still have a speed
    // value in `tags`?
    function familyHasAnyValue(tags, column) {
        return rows.some(function(row) {
            var cell = row[column];
            return cell && !!tags[cellBaseKey(column, cell) + ':speed'];
        });
    }

    function tableHasAnyValue(tags) {
        return COLUMNS.some(function(column) {
            return familyHasAnyValue(tags, column);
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
                        // obvious (hatched background) rather than leaving a
                        // blank-looking cell
                        d3_select(this)
                            .attr('class', 'speed-limit-table-na');
                        return;
                    }
                    // the combobox caret is inserted as a sibling of the
                    // input, positioned via a negative margin that assumes a
                    // flex row parent (same as .form-field-input-wrap) - wrap
                    // in one here since the <td> itself must stay a plain
                    // table-cell for the table's column layout
                    var inputWrap = d3_select(this)
                        .append('div')
                        .attr('class', 'speed-limit-table-input-wrap');
                    var input = inputWrap
                        .append('input')
                        .attr('type', 'text')
                        .attr('data-column', column)
                        .attr('placeholder', cell.allowNone ? 'e.g. 120, or "none"' : '')
                        .call(utilNoAuto)
                        .call(uiCombobox(context, 'speedlimittable-' + column + '-' + i)
                            .data(comboDataFor(column, cell)));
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
                    // a sibling row can share this same base key with a
                    // different variantValue (e.g. "N s pruhy" and "Horní N"
                    // both resolve to railway:signal:speed_limit:cant_deficiency) - only
                    // clear it if THIS row's own variant is the one actually
                    // stored there, so blanking an already-blank sibling
                    // field doesn't wipe out the other row's value
                    if (tags[base] === cell.variantValue) {
                        delete tags[base];
                        delete tags[speedKey];
                        delete tags[formKey];
                    }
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
                    // tag values must always be strings - parseFloat/
                    // parseLocaleFloat above can return a raw number, which
                    // isn't cleaned away until blur (same deferred-cleaning
                    // convention as input.js's change()), but still has to
                    // be stringified immediately or anything that assumes
                    // tags are strings (e.g. the raw tag editor) breaks on it
                    tags[speedKey] = onInput ? String(rawValue) : context.cleanTagValue(rawValue);
                    tags[formKey] = 'sign';
                }

                // the family top-level marker tags (e.g.
                // railway:signal:speed_limit=CZ-D1:rychlostnik and
                // railway:signal:speed_limit_distant=CZ-D1:predvestnik) are
                // what the Rychlostník/Předvěstník/combo presets match on:
                // whenever at least one value is present in the table, keep
                // each family's marker tag present iff its column has at
                // least one value; suppress this update when the table has
                // no values left so removing the last value keeps the entity
                // matched to its preset
                if (tableHasAnyValue(tags)) {
                    COLUMNS.forEach(function(col) {
                        var family = families[col];
                        if (familyHasAnyValue(tags, col)) {
                            tags[family.key] = family.value;
                        } else if (tags[family.key] === family.value) {
                            delete tags[family.key];
                        }
                    });
                }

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
                // different variantValue (e.g. the two alternate "cant_deficiency"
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
