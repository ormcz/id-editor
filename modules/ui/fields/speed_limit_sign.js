import { dispatch as d3_dispatch } from 'd3-dispatch';
import { select as d3_select } from 'd3-selection';

import { uiCombobox } from '../combobox';
import { t, localizer } from '../../core/localizer';
import { utilGetSetValue, utilNoAuto, utilRebind } from '../../util';
import { likelyRawNumberFormat } from './input';

var NONE_VALUE = 'none';

// Many Czech railway signs (speed limit signs and their distant counterparts)
// occupy one of a small set of named "subtype" slots on a signal
// (railway:signal:speed_limit:<subtype>), each of which can hold one of a
// couple of alternative physical sign variants. Entering a speed here writes
// that subtype's variant marker and :form=sign alongside the speed itself,
// atomically, derived from this field's own key - mirrors directionalCombo's
// callback-based multi-tag write.
export function uiFieldSpeedLimitSign(field, context) {
    var dispatch = d3_dispatch('change');
    var input = d3_select(null);
    var formatFloat = localizer.floatFormatter(localizer.languageCode());
    var parseLocaleFloat = localizer.floatParser(localizer.languageCode());

    var metricValues = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
    var comboData = metricValues.map(comboValues);
    if (field.allowNone) comboData = comboData.concat([comboValues(NONE_VALUE)]);
    var speedCombo = uiCombobox(context, 'speedlimitsign')
        .data(comboData);

    var baseKey = field.key.replace(/:speed$/, '');

    function comboValues(d) {
        var value = typeof d === 'number' ? formatFloat(d) : d;
        return { value: value, title: value };
    }


    function speedLimitSign(selection) {
        var wrap = selection.selectAll('.form-field-input-wrap')
            .data([0]);

        wrap = wrap.enter()
            .append('div')
            .attr('class', 'form-field-input-wrap form-field-input-' + field.type)
            .merge(wrap);

        input = wrap.selectAll('input.speedlimitsign-number')
            .data([0]);

        input = input.enter()
            .append('input')
            .attr('type', 'text')
            .attr('class', 'speedlimitsign-number')
            .attr('id', field.domId)
            .call(utilNoAuto)
            .call(speedCombo)
            .merge(input);

        input
            .on('input', change(true))
            .on('change', change())
            .on('blur', change());
    }


    function change(onInput) {
        return function() {
            var value = utilGetSetValue(input).trim();

            dispatch.call('change', this, function(tags) {
                if (!value) {
                    delete tags[baseKey];
                    delete tags[field.key];
                    delete tags[baseKey + ':form'];
                    return tags;
                }

                if (field.allowNone && value.toLowerCase() === NONE_VALUE) {
                    tags[baseKey] = field.variantValue;
                    tags[field.key] = NONE_VALUE;
                    tags[baseKey + ':form'] = 'sign';
                    return tags;
                }

                var rawValue = likelyRawNumberFormat.test(value)
                    ? parseFloat(value)
                    : parseLocaleFloat(value);
                if (isNaN(rawValue)) rawValue = value;

                tags[baseKey] = field.variantValue;
                tags[field.key] = onInput ? rawValue : context.cleanTagValue(rawValue);
                tags[baseKey + ':form'] = 'sign';
                return tags;
            }, onInput);
        };
    }


    speedLimitSign.tags = function(tags) {
        // a sibling field can share this same baseKey with a different
        // variantValue (e.g. the two alternate "fast" signs) - only show a
        // value here when this field's own variant is the one actually
        // present, so the two don't both appear populated at once
        var variantMatches = !tags[baseKey] || tags[baseKey] === field.variantValue;
        var rawValue = variantMatches ? tags[field.key] : undefined;
        var value = rawValue;
        var isMixed = Array.isArray(value);

        if (!isMixed) {
            if (field.allowNone && rawValue === NONE_VALUE) {
                value = NONE_VALUE;
            } else if (rawValue) {
                value = parseInt(rawValue, 10);
                value = isNaN(value) ? rawValue : formatFloat(value);
            } else {
                value = '';
            }
        }

        utilGetSetValue(input, typeof value === 'string' ? value : '')
            .attr('title', isMixed ? value.filter(Boolean).join('\n') : null)
            .attr('placeholder', isMixed ? t('inspector.multiple_values') : field.placeholder())
            .classed('mixed', isMixed);
    };


    speedLimitSign.focus = function() {
        input.node().focus();
    };


    speedLimitSign.entityIDs = function() {};


    return utilRebind(speedLimitSign, dispatch, 'on');
}
