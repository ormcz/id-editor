import { actionChangeTags } from '../actions/change_tags';
import { t } from '../core/localizer';
import { utilDisplayLabel } from '../util/utilDisplayLabel';
import { validationIssue, validationIssueFix } from '../core/validation';

// "Všechny koleje bez trakčního vedení" (all tracks without catenary) is meant
// to cover every direction at once - if it's tagged with only one
// turn_direction value, that's very likely a mistagging of the dedicated
// single-direction sign instead (left/right/through), though it's not
// impossible for the all-directions sign to legitimately apply to only one
// direction at a given spot, so this is a warning, not an error.
const ALL_DIRECTIONS_VALUE = 'CZ-D1:vsechny_koleje_bez_trakcniho_vedeni';

const specificSignByDirection = {
    left: 'CZ-D1:kolej_doleva_bez_trakcniho_vedeni',
    right: 'CZ-D1:kolej_doprava_bez_trakcniho_vedeni',
    through: 'CZ-D1:kolej_primo_bez_trakcniho_vedeni'
};

export function validationOrmczElectricitySingleDirection() {
    const type = 'ormcz_electricity_single_direction';

    const validation = function checkElectricitySingleDirection(entity) {
        const tags = entity.tags;
        if (tags['railway:signal:electricity'] !== ALL_DIRECTIONS_VALUE) return [];

        const turnDirection = tags['railway:signal:electricity:turn_direction'];
        if (!turnDirection) return [];

        const directions = turnDirection.split(';').filter(Boolean);
        if (directions.length !== 1) return [];

        const direction = directions[0];
        const specificValue = specificSignByDirection[direction];
        if (!specificValue) return [];

        return [new validationIssue({
            type: type,
            severity: 'warning',
            message: function(context) {
                const currEntity = context.hasEntity(this.entityIds[0]);
                return currEntity ? t.append(`issues.${type}.message`, {
                    feature: utilDisplayLabel(currEntity, context.graph()),
                    direction: direction
                }) : '';
            },
            reference: showReference,
            entityIds: [entity.id],
            dynamicFixes: () => [
                new validationIssueFix({
                    icon: 'iD-icon-apply',
                    title: t.append(`issues.${type}.fix.title`),
                    onClick: function(context) {
                        const entityId = this.issue.entityIds[0];
                        const currEntity = context.entity(entityId);
                        const newTags = Object.assign({}, currEntity.tags);  // shallow copy
                        newTags['railway:signal:electricity'] = specificValue;
                        delete newTags['railway:signal:electricity:turn_direction'];
                        context.perform(
                            actionChangeTags(entityId, newTags),
                            t(`issues.${type}.fix.annotation`)
                        );
                    }
                })
            ]
        })];

        function showReference(selection) {
            selection.selectAll('.issue-reference')
                .data([0])
                .enter()
                .append('div')
                .attr('class', 'issue-reference')
                .call(t.append(`issues.${type}.reference`));
        }
    };

    validation.type = type;

    return validation;
}
