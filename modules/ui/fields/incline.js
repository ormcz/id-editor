import { dispatch as d3_dispatch } from 'd3-dispatch';
import { select as d3_select } from 'd3-selection';

import { t, localizer } from '../../core/localizer';
import { utilGetSetValue, utilNoAuto, utilRebind } from '../../util';
import { likelyRawNumberFormat } from './input';

var PERMILLE = '‰';

export function uiFieldIncline(field, context) {
    var dispatch = d3_dispatch('change');
    var unitInput = d3_select(null);
    var input = d3_select(null);
    var _tags;
    var formatFloat = localizer.floatFormatter(localizer.languageCode());
    var parseLocaleFloat = localizer.floatParser(localizer.languageCode());


    function incline(selection) {
        var wrap = selection.selectAll('.form-field-input-wrap')
            .data([0]);

        wrap = wrap.enter()
            .append('div')
            .attr('class', 'form-field-input-wrap form-field-input-' + field.type)
            .merge(wrap);

        input = wrap.selectAll('input.incline-number')
            .data([0]);

        input = input.enter()
            .append('input')
            .attr('type', 'text')
            .attr('class', 'incline-number')
            .attr('id', field.domId)
            .call(utilNoAuto)
            .merge(input);

        input
            .on('change', change)
            .on('blur', change);

        unitInput = wrap.selectAll('input.incline-unit')
            .data([0]);

        unitInput = unitInput.enter()
            .append('input')
            .attr('type', 'text')
            .attr('class', 'incline-unit')
            .attr('value', PERMILLE)
            .attr('readonly', 'readonly')
            .attr('aria-label', t('inspector.permille_unit'))
            .call(utilNoAuto)
            .merge(unitInput);
    }


    function change() {
        var tag = {};
        var value = utilGetSetValue(input).trim();

        // don't override multiple values with blank string
        if (!value && Array.isArray(_tags[field.key])) return;

        if (!value) {
            tag[field.key] = undefined;
        } else {
            var rawValue = likelyRawNumberFormat.test(value)
                ? parseFloat(value)
                : parseLocaleFloat(value);
            if (isNaN(rawValue)) {
                tag[field.key] = context.cleanTagValue(value);
            } else {
                tag[field.key] = context.cleanTagValue(rawValue + ' ' + PERMILLE);
            }
        }

        dispatch.call('change', this, tag);
    }


    incline.tags = function(tags) {
        _tags = tags;

        var rawValue = tags[field.key];
        var value = rawValue;
        var isMixed = Array.isArray(value);

        if (!isMixed && value) {
            var numeric = parseFloat(String(value).replace(PERMILLE, '').trim());
            value = isNaN(numeric) ? rawValue : formatFloat(numeric);
        }

        utilGetSetValue(input, typeof value === 'string' ? value : '')
            .attr('title', isMixed ? value.filter(Boolean).join('\n') : null)
            .attr('placeholder', isMixed ? t('inspector.multiple_values') : field.placeholder())
            .classed('mixed', isMixed);
    };


    incline.focus = function() {
        input.node().focus();
    };


    incline.entityIDs = function() {};


    return utilRebind(incline, dispatch, 'on');
}
