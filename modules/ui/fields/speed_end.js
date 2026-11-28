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
    var _isEnd = false;
    var formatFloat = localizer.floatFormatter(localizer.languageCode());
    var parseLocaleFloat = localizer.floatParser(localizer.languageCode());

    var metricValues = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];

    var speedCombo = uiCombobox(context, 'speedend')
        .data(metricValues.map(comboValues));

    function comboValues(d) {
        return {
            value: formatFloat(d),
            title: formatFloat(d)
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
            .on('change', change)
            .on('blur', change);

        unitInput = wrap.selectAll('select.speedend-unit')
            .data([0]);

        var unitInputEnter = unitInput.enter()
            .append('select')
            .attr('class', 'speedend-unit')
            .attr('aria-label', t('inspector.speed_unit'));

        unitInputEnter.append('option')
            .attr('value', 'km/h')
            .text('km/h');

        unitInputEnter.append('option')
            .attr('value', END_VALUE)
            .text(END_VALUE);

        unitInput = unitInputEnter.merge(unitInput);

        unitInput
            .on('change', changeUnit);
    }


    function changeUnit() {
        _isEnd = (utilGetSetValue(unitInput) === END_VALUE);
        updateInputState();
        change();
    }


    function updateInputState() {
        unitInput.property('value', _isEnd ? END_VALUE : 'km/h');
        input
            .classed('disabled', _isEnd)
            .attr('readonly', _isEnd ? 'readonly' : null);
        if (_isEnd) {
            utilGetSetValue(input, '');
        }
    }


    function change() {
        var tag = {};

        if (_isEnd) {
            tag[field.key] = END_VALUE;
            dispatch.call('change', this, tag);
            return;
        }

        var value = utilGetSetValue(input).trim();

        if (value.toLowerCase() === END_VALUE) {
            _isEnd = true;
            updateInputState();
            tag[field.key] = END_VALUE;
            dispatch.call('change', this, tag);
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
            tag[field.key] = context.cleanTagValue(rawValue);
        }

        dispatch.call('change', this, tag);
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
                value = parseInt(rawValue, 10);
                value = isNaN(value) ? rawValue : formatFloat(value);
            }
        } else {
            _isEnd = false;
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
