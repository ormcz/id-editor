import { actionChangeTags } from '../actions/change_tags';
import { t } from '../core/localizer';
import { utilDisplayLabel } from '../util/utilDisplayLabel';
import { validationIssue, validationIssueFix } from '../core/validation';

// https://wiki.openstreetmap.org/wiki/Key:usage
// "A track that is tagged with usage=main or usage=branch should not also be
// tagged with service=*". industrial/military/test/tourism railways are the
// documented exception and may legitimately carry both.
const railwayValues = {
    rail: true,
    subway: true,
    tram: true,
    monorail: true,
    narrow_gauge: true,
    miniature: true,
    preserved: true
};

const conflictingUsageValues = {
    main: true,
    branch: true
};

export function validationOrmczUsageServiceConflict() {
    const type = 'ormcz_usage_service_conflict';

    const validation = function checkUsageServiceConflict(entity) {
        const tags = entity.tags;
        if (!railwayValues[tags.railway]) return [];
        if (!conflictingUsageValues[tags.usage]) return [];
        if (!tags.service) return [];

        return [new validationIssue({
            type: type,
            severity: 'warning',
            message: function(context) {
                const currEntity = context.hasEntity(this.entityIds[0]);
                return currEntity ? t.append(`issues.${type}.message`, {
                    feature: utilDisplayLabel(currEntity, context.graph()),
                    usage: tags.usage,
                    service: tags.service
                }) : '';
            },
            reference: showReference,
            entityIds: [entity.id],
            dynamicFixes: () => [
                createIssueFix('usage'),
                createIssueFix('service')
            ]
        })];

        function createIssueFix(tagToRemove) {
            return new validationIssueFix({
                icon: 'iD-operation-delete',
                title: t.append('issues.fix.remove_named_tag.title', { tag: tagToRemove }),
                onClick: function(context) {
                    const entityId = this.issue.entityIds[0];
                    const currEntity = context.entity(entityId);
                    const newTags = Object.assign({}, currEntity.tags);  // shallow copy
                    delete newTags[tagToRemove];
                    context.perform(
                        actionChangeTags(entityId, newTags),
                        t('issues.fix.remove_named_tag.annotation', { tag: tagToRemove })
                    );
                }
            });
        }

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
