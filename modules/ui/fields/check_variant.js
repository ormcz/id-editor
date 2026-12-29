import { dispatch as d3_dispatch } from 'd3-dispatch';

import { utilRebind } from '../../util';
import { uiFieldDefaultCheck } from './check';

// Wraps a plain yes/no check so that checking it writes a *fixed*,
// preconfigured value (field.variantValue) to field.key instead of 'yes',
// plus a sibling `<key>:form=sign` tag (cleared again when unchecked) -
// same "a sign is either present or it isn't" semantics as radioVariant,
// but for a sign whose variant is never actually a user choice (e.g. the
// backup radio sign slot, which per the signage spec is always the
// "switch channel group" sign - there's nothing to pick, only whether
// it's there).
export function uiFieldCheckVariant(field, context) {
    var dispatch = d3_dispatch('change');
    var checkField = Object.assign({}, field, { type: 'defaultCheck' });
    var check = uiFieldDefaultCheck(checkField, context);

    check.on('change', function(t) {
        var checked = t[field.key] !== undefined;
        dispatch.call('change', this, function(tags) {
            if (checked) {
                tags[field.key] = field.variantValue;
                tags[field.key + ':form'] = 'sign';
            } else {
                delete tags[field.key];
                delete tags[field.key + ':form'];
            }
            return tags;
        });
    });

    function checkVariant(selection) {
        selection.call(check);
    }

    checkVariant.tags = function(tags) {
        // present the fixed variantValue to the underlying check as a plain
        // yes/no, so it renders "Yes"/"No" instead of the raw tag value
        var translated = Object.assign({}, tags);
        translated[field.key] = tags[field.key] === field.variantValue ? 'yes' : undefined;
        check.tags(translated);
    };

    checkVariant.focus = function() {
        check.focus();
    };

    checkVariant.entityIDs = function(val) {
        if (check.entityIDs) check.entityIDs(val);
    };

    return utilRebind(checkVariant, dispatch, 'on');
}
