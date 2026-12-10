import { dispatch as d3_dispatch } from 'd3-dispatch';
import { select as d3_select } from 'd3-selection';

import { uiCombobox } from '../combobox';
import { t, localizer } from '../../core/localizer';
import { utilGetSetValue, utilNoAuto, utilRebind } from '../../util';
import { likelyRawNumberFormat } from './input';

var END_VALUE = 'end';

export function uiFieldSpeedEnd(field, context) {
    var dispatch = d3_dispatch('change');
    var unitInput = d3_select(null);
    var input = d3_select(null);
    var _tags;
    var _isImperial = false;
    var _isEnd = false;
    var formatFloat = localizer.floatFormatter(localizer.languageCode());
    var parseLocaleFloat = localizer.floatParser(localizer.languageCode());

    var metricValues = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
    var imperialValues = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];

    var speedCombo = uiCombobox(context, 'speedend')
        .data(metricValues.map(comboValues));
    var unitCombo = uiCombobox(context, 'speedend-unit')
        .data(['km/h', 'mph', END_VALUE].map(comboValues));

    function comboValues(d) {
        var value = typeof d === 'number' ? formatFloat(d) : d;
        return {
            value: value,
            title: value
        };
    }


    function speedEnd(selection) {
        var wrap = selection.selectAll('.form-field-input-wrap')
            .data([0]);

        wrap = wrap.enter()
            .append('div')
            .attr('class', 'form-field-input-wrap form-field-input-' + field.type)
            .merge(wrap);

        input = wrap.selectAll('input.speedend-number')
            .data([0]);

        input = input.enter()
            .append('input')
            .attr('type', 'text')
            .attr('class', 'speedend-number')
            .attr('id', field.domId)
            .call(utilNoAuto)
            .call(speedCombo)
            .merge(input);

        input
            .on('input', change(true))
            .on('change', change())
            .on('blur', change());

        unitInput = wrap.selectAll('input.speedend-unit')
            .data([0]);

        unitInput = unitInput.enter()
            .append('input')
            .attr('type', 'text')
            .attr('class', 'speedend-unit')
            .attr('aria-label', t('inspector.speed_unit'))
            .call(utilNoAuto)
            .call(unitCombo)
            .merge(unitInput);

        unitInput
            .on('blur', changeUnit)
            .on('change', changeUnit);
    }


    function changeUnit() {
        var unit = utilGetSetValue(unitInput);
        if (unit === END_VALUE) {
            _isEnd = true;
        } else {
            _isEnd = false;
            _isImperial = (unit === 'mph');
        }
        updateInputState();
        change()();
    }


    function setUnitSuggestions() {
        speedCombo.data((_isImperial ? imperialValues : metricValues).map(comboValues));
    }


    function updateInputState() {
        setUnitSuggestions();
        utilGetSetValue(unitInput, _isEnd ? END_VALUE : (_isImperial ? 'mph' : 'km/h'));
        input
            .classed('disabled', _isEnd)
            .attr('readonly', _isEnd ? 'readonly' : null);
        if (_isEnd) {
            utilGetSetValue(input, '');
        }
    }


    function change(onInput) {
        return function() {
            var tag = {};

            if (_isEnd) {
                tag[field.key] = END_VALUE;
                dispatch.call('change', this, tag, onInput);
                return;
            }

            var value = utilGetSetValue(input).trim();

            if (value.toLowerCase() === END_VALUE) {
                _isEnd = true;
                updateInputState();
                tag[field.key] = END_VALUE;
                dispatch.call('change', this, tag, onInput);
                return;
            }

            // don't override multiple values with blank string
            if (!value && Array.isArray(_tags[field.key])) return;

            if (!value) {
                tag[field.key] = undefined;
            } else {
                var rawValue = likelyRawNumberFormat.test(value)
                    ? parseFloat(value)
                    : parseLocaleFloat(value);
                if (isNaN(rawValue)) rawValue = value;
                if (isNaN(rawValue) || !_isImperial) {
                    tag[field.key] = onInput ? rawValue : context.cleanTagValue(rawValue);
                } else {
                    tag[field.key] = onInput ? rawValue + ' mph' : context.cleanTagValue(rawValue + ' mph');
                }
            }

            dispatch.call('change', this, tag, onInput);
        };
    }


    speedEnd.tags = function(tags) {
        _tags = tags;

        var rawValue = tags[field.key];
        var value = rawValue;
        var isMixed = Array.isArray(value);

        if (!isMixed) {
            _isEnd = (rawValue === END_VALUE);
            if (_isEnd) {
                value = '';
            } else if (rawValue) {
                _isImperial = (typeof rawValue === 'string' && rawValue.indexOf('mph') >= 0);
                value = parseInt(rawValue, 10);
                value = isNaN(value) ? rawValue : formatFloat(value);
            } else {
                _isImperial = false;
            }
        } else {
            _isEnd = false;
            _isImperial = false;
        }

        updateInputState();

        utilGetSetValue(input, typeof value === 'string' ? value : '')
            .attr('title', isMixed ? value.filter(Boolean).join('\n') : null)
            .attr('placeholder', isMixed ? t('inspector.multiple_values') : field.placeholder())
            .classed('mixed', isMixed);
    };


    speedEnd.focus = function() {
        input.node().focus();
    };


    speedEnd.entityIDs = function() {};


    return utilRebind(speedEnd, dispatch, 'on');
}
