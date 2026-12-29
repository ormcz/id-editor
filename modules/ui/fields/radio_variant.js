import { dispatch as d3_dispatch } from 'd3-dispatch';

import { utilRebind } from '../../util';
import { uiFieldCombo } from './combo';

// Wraps a plain combo field so that picking a value also sets a sibling
// `<key>:form=sign` tag (cleared again when the value is cleared). Every
// railway:signal:* sign in this scheme always carries :form=sign, but only
// while the sign itself is actually present - used for the optional
// "backup radio sign" slot, which can hold any one of several radio sign
// variants, same as the primary slot but one level deeper.
export function uiFieldRadioVariant(field, context) {
    var dispatch = d3_dispatch('change');
    var comboField = Object.assign({}, field, { type: 'combo' });
    var combo = uiFieldCombo(comboField, context);

    combo.on('change', function(t) {
        var value = t[field.key];
        dispatch.call('change', this, function(tags) {
            if (value === undefined || value === '') {
                delete tags[field.key];
                delete tags[field.key + ':form'];
            } else {
                tags[field.key] = value;
                tags[field.key + ':form'] = 'sign';
            }
            return tags;
        });
    });

    function radioVariant(selection) {
        selection.call(combo);
    }

    radioVariant.tags = function(tags) {
        combo.tags(tags);
    };

    radioVariant.focus = function() {
        combo.focus();
    };

    radioVariant.entityIDs = function(val) {
        if (combo.entityIDs) combo.entityIDs(val);
    };

    return utilRebind(radioVariant, dispatch, 'on');
}
