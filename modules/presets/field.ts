import type { Field, Geometry } from '@openstreetmap/id-tagging-schema';
import { localizer, t, type ReplacementsSimple, type LocalizedTextRenderer } from '../core/localizer';
import { utilSafeClassName } from '../util/util';
import { LANGUAGE_SUFFIX_REGEX } from '../ui/fields';

export interface presetField extends Omit<Field, 'label' | 'terms' | 'placeholder'> {
  id: string;
  safeid: string;
  matchGeometry(geom: Geometry): boolean;
  matchAllGeometry(geometries: Geometry[]): boolean;
  t: {
    (scope: string, options?: ReplacementsSimple): string;
    append: typeof t.append;
  };
  t_all: typeof localizer.t_all;
  hasTextForStringId(scope: string): boolean;
  title(): string;
  label(): LocalizedTextRenderer;
  placeholder(): string;
  originalTerms: string[];
  terms(): string[];
  allKeys(tags: Tags): TagKey[];
  overrideLabel?: string;
  locationSetID?: string;
}

//
// `presetField` decorates a given `field` Object
// with some extra methods for searching and matching geometry
//
export function presetField(fieldID: string, field: Field) {
  const _this = <presetField>(<unknown>Object.assign({}, field));   // shallow copy

  _this.id = fieldID;

  // for use in classes, element ids, css selectors
  _this.safeid = utilSafeClassName(fieldID);

  _this.matchGeometry = (geom) => !_this.geometry || _this.geometry.indexOf(geom) !== -1;

  _this.matchAllGeometry = (geometries) => {
    return !_this.geometry || geometries.every(geom => _this.geometry!.indexOf(geom) !== -1);
  };

  const _t: presetField['t'] = (scope, options) => t(`_tagging.presets.fields.${fieldID}.${scope}`, options);
  _this.t_all = (scope, options) => localizer.t_all(`_tagging.presets.fields.${fieldID}.${scope}`, options);
  _t.append = (scope, options) => t.append(`_tagging.presets.fields.${fieldID}.${scope}`, options);
  _this.t = _t;

  _this.hasTextForStringId = (scope) => localizer.hasTextForStringId(`_tagging.presets.fields.${fieldID}.${scope}`);

  _this.title = () => _this.t('label', { 'default': fieldID });
  _this.label = () => _this.t.append('label', { 'default': fieldID });

  _this.placeholder = () => _this.t('placeholder', { 'default': '' });

  _this.originalTerms = field.terms || [];

  _this.terms = () => _this.t_all('terms', { 'default': _this.originalTerms });

  _this.increment = (_this.type === 'number' || _this.type === 'integer') ? (_this.increment || 1) : undefined;

  /** all keys controlled by this field */
  _this.allKeys = (tags) => {
    const allKeys = new Set<TagKey>();
    if (_this.key) allKeys.add(_this.key);
    if (_this.keys) _this.keys.forEach(key => allKeys.add(key));
    if (field.type === 'directionalCombo' && field.key) {
        // directionalCombo fields can have an additional key describing the for
        // cases where both directions share a "common" value.
        // The field also support *:both. The preset decides which field to write to.
        const otherKey = field.key.includes(':both')
            ? field.key.replace(/:both(:|$)/, '$1')
            : `${field.key}:both`;
        allKeys.add(otherKey);
    }
    if (field.type === 'localized' && field.key && tags) {
        const prefix = `${field.key}:`;
        Object.keys(tags)
            .filter(k => k.startsWith(prefix))
            .filter(k => LANGUAGE_SUFFIX_REGEX.test(k))
            .forEach(key => allKeys.add(key));
    }
    if (field.type === 'multiCombo' && field.key && tags) {
        const prefix = field.key + (field.key.endsWith(':') ? '' : ':');
        Object.keys(tags)
            .filter(k => k.startsWith(prefix))
            .forEach(key => allKeys.add(key));
    }
    // speedLimitTable/radioVariant/checkVariant are custom field types not
    // known to the upstream @openstreetmap/id-tagging-schema types package
    // this fork's `Field` type is imported from, hence the `as`-casts below
    if ((field.type as string) === 'speedLimitTable') {
        // manages every row's <family>:<subtype>(:speed)(:form) triplet, for
        // each of the up to two columns a row has, plus each family's own
        // top-level marker key - see uiFieldSpeedLimitTable
        type Cell = { subtype: string };
        const tableField = field as unknown as {
            families?: Record<string, { key: string; value: string }>;
            rows?: { speedLimit?: Cell; distant?: Cell }[];
        };
        const families = tableField.families || {};
        Object.values(families).forEach(family => allKeys.add(family.key));
        if (tableField.rows) {
            tableField.rows.forEach(row => {
                (['speedLimit', 'distant'] as const).forEach(column => {
                    const cell = row[column];
                    const family = families[column];
                    if (!cell || !family) return;
                    const base = `${family.key}:${cell.subtype}`;
                    allKeys.add(base);
                    allKeys.add(`${base}:speed`);
                    allKeys.add(`${base}:form`);
                });
            });
        }
    }
    if (((field.type as string) === 'radioVariant' || (field.type as string) === 'checkVariant') && field.key) {
        // also covers :form=sign, written alongside field.key - see uiFieldRadioVariant/uiFieldCheckVariant
        allKeys.add(`${field.key}:form`);
    }
    // deliberately NOT including companionTag's key here: allKeys() is what
    // the field's own remove/revert buttons act on (see field.js's remove()/
    // revert()), and more than one field can independently cause the
    // companion tag to be set (e.g. the backup checkbox, frequency, and
    // shape fields all write the same companion) - there's no way to tell
    // whether THIS field is the one that caused it, so the safe default is
    // to never let removing/reverting a dependent field touch it
    return [...allKeys];
  };

  return _this;
}
