import type { Geometry, Preset } from '@openstreetmap/id-tagging-schema';
import { localizer, t } from '../core/localizer';
import { osmAreaKeys, osmAreaKeysExceptions } from '../osm/tags';
import { utilObjectOmit } from '../util';
import { utilSafeClassName, utilStripDiacritics } from '../util/util';
import { locationManager } from '../core/location_manager';
import type { presetField } from './field';
import type { Vec2 } from '../geo/vector';

export interface presetPreset extends Omit<Preset,
  | 'fields'
  | 'moreFields'
  | 'matchScore'
  | 'addTags'
  | 'removeTags'
  | 'name'
  | 'aliases'
  | 'terms'
  | 'reference'
> {
  id: string;
  safeid: string;
  originalTerms: string[];
  originalName: string;
  originalAliases: string[];
  originalScore: number;
  originalReference: Partial<NonNullable<Preset['reference']>>;
  originalFields: string[];
  originalMoreFields: string[];
  fields(loc?: Vec2): presetField[];
  moreFields(loc?: Vec2): presetField[];
  locationSetID?: string;
  matchGeometry(geometry: Geometry): boolean;
  matchAllGeometry(geometries: Geometry[]): boolean;
  matchScore(entityTags: Tags): number;
  iconStack(tags?: Tags): string[];
  setTags(tags: Tags, geometry: Geometry, skipFieldDefaults?: boolean, loc?: Vec2): Tags;
  unsetTags(tags: Tags, geometry: Geometry, ignoringKeys?: string[], skipFieldDefaults?: boolean, loc?: Vec2): Tags;
  t: presetField['t'];
  t_all: typeof localizer.t_all;
  addTags: Tags;
  removeTags: Tags;
  name(): string;
  nameLabel(): d3.Selector;
  subtitle(): string | undefined | null;
  subtitleLabel(): d3.Selector | null;
  suggestion?: boolean;
  aliases(): string[];
  terms(): string[];
  reference(): { key: string; value?: string } | { qid: string };
  searchName(): string;
  searchNameStripped(): string;
  searchAliases(): string[];
  searchAliasesStripped(): string[];
  isFallback(): boolean;
  getParentPreset(): presetPreset | undefined;
  addable: GetSet<presetPreset, boolean>;
}

// Resolves a speed value to the sprite symbol id drawing that real number on
// the named icon set (e.g. 'rychlostnik-n') - the "none" end-of-NS sentinel
// maps to a dedicated "-end" icon, and a value with no exact matching icon
// (off the sign's real display grid) falls back to an "-unknown" icon,
// mirroring the source icon set's own convention for unrepresentable values.
function resolveSpeedIcon(iconSet: string, speedVal: TagValue): string {
  if (speedVal === 'none') {
    return `iD-ormcz-signal-speed-${iconSet}-end`;
  }
  const num = parseInt(speedVal as string, 10);
  const step = iconSet.startsWith('predvestnik') ? 10 : 5;
  if (!isNaN(num) && num >= 10 && num <= 160 && num % step === 0) {
    return `iD-ormcz-signal-speed-${iconSet}-${num}`;
  }
  return `iD-ormcz-signal-speed-${iconSet}-unknown`;
}

const SLOPE_UP_RE = /^(2\.5|5|[1-5][05]|60)\s*‰?$/;
const SLOPE_DOWN_RE = /^-\s*(2\.5|5|[1-5][05]|60)\s*‰?$/;

// Resolves a slope sign's incline tag to its numbered icon variant when it
// falls on the real sign grid (2.5, 5, 10, ..., 60 ‰), falling back to the
// base (unknown-number) icon otherwise.
function resolveSlopeIcon(baseIcon: string, inclineVal: TagValue | undefined): string {
  if (typeof inclineVal !== 'string' || !inclineVal) return baseIcon;
  const trimmed = inclineVal.trim();
  const match = baseIcon === 'iD-ormcz-signal-slope-up'
    ? SLOPE_UP_RE.exec(trimmed)
    : baseIcon === 'iD-ormcz-signal-slope-down'
      ? SLOPE_DOWN_RE.exec(trimmed)
      : null;
  if (!match) return baseIcon;
  return `${baseIcon}-${match[1].replace('.', '_')}`;
}

// A `turn_direction` tag is a semiCombo (semicolon-separated list of
// left/right/through) - one arrow icon per selected direction, in the
// order they appear in the tag.
function turnDirectionIcons(val: TagValue | undefined): string[] {
  if (typeof val !== 'string' || !val) return [];
  return val.split(';').filter(Boolean).map(dir => `iD-ormcz-signal-turn-${dir}`);
}

type IconStackRule = { key: string; variants: Record<string, string> };
type TagIconRule = { key: string; value?: string; icon: string };

// Builds the full ordered icon stack for an entity: a "base" icon or icon
// group (the sign itself, resolved either from `iconStack` variant rules,
// a `tagIcons` shape-variant lookup, or the preset's own fixed `icon`),
// surrounded by a handful of decorators derived purely from the entity's
// own tags - so presets never have to author these explicitly:
//   - "shortened braking distance": any `<family>:shortened=yes`, at the
//     very top, for every sign family alike.
//   - "applies immediately": `railway:signal:speed_limit:immediate=yes`,
//     speed-limit specific, sitting just below the distant group (if any).
//   - turn direction arrows: any `<family>:turn_direction`, normally at
//     the very bottom - except on a combined speed-limit/distant entity,
//     where the distant sign's own arrows sit right below the distant
//     icons instead, and only the speed-limit sign's arrows go to the
//     very bottom.
//   - Pískejte's nearby crossing position(s): one generic marker per
//     semicolon-separated entry, at the very top.
function resolveDecoratedIconStack(
  preset: presetPreset,
  tags: Tags,
  iconStackRules: IconStackRule[] | undefined,
  tagIconRules: TagIconRule[] | undefined
): string[] {
  let base: string[] = [];
  let distantCount = 0; // leading base icons sourced from *_distant rules
  if (iconStackRules) {
    let sawNonDistant = false;
    for (const rule of iconStackRules) {
      const variantVal = tags[rule.key];
      if (variantVal === undefined) continue;
      const iconSet = rule.variants[variantVal];
      if (!iconSet) continue;
      const speedVal = tags[`${rule.key}:speed`];
      if (speedVal === undefined) continue;
      base.push(resolveSpeedIcon(iconSet, speedVal));
      if (rule.key.includes(':speed_limit_distant:') && !sawNonDistant) {
        distantCount++;
      } else {
        sawNonDistant = true;
      }
    }
  }

  if (!base.length && tagIconRules) {
    for (const rule of tagIconRules) {
      const val = tags[rule.key];
      if (val === undefined) continue;
      if (rule.value !== undefined && val !== rule.value) continue;
      base = [rule.icon];
      break;
    }
  }

  if (!base.length && preset.icon) {
    const resolved = (preset.icon === 'iD-ormcz-signal-slope-up' || preset.icon === 'iD-ormcz-signal-slope-down')
      ? resolveSlopeIcon(preset.icon, tags['railway:signal:slope:incline'])
      : preset.icon;
    base = [resolved];
  }
  if (!base.length) return [];

  // every railway:signal:<family> key this preset's own `tags` requires -
  // lets the decorators below apply generically to any sign without each
  // preset having to declare them itself
  const familyPrefixes = Object.keys(preset.tags || {}).filter(k => /^railway:signal:[a-z_]+$/.test(k));
  const isSpeedLimitCombo = familyPrefixes.includes('railway:signal:speed_limit') &&
    familyPrefixes.includes('railway:signal:speed_limit_distant');

  const top: string[] = [];

  const crossingVal = tags['railway:signal:whistle:crossing_position'];
  if (typeof crossingVal === 'string' && crossingVal) {
    const count = crossingVal.split(';').filter(Boolean).length;
    for (let i = 0; i < count; i++) top.push('iD-ormcz-signal-crossing-position');
  }

  if (familyPrefixes.some(prefix => tags[`${prefix}:shortened`] === 'yes')) {
    top.push('iD-ormcz-signal-shortened');
  }

  // sits between the distant group and the speed-limit group when both
  // are present (the combo preset); elsewhere this never fires since
  // these two tags only ever apply to speed-limit presets
  const betweenGroups: string[] = [];
  if (isSpeedLimitCombo) {
    betweenGroups.push(...turnDirectionIcons(tags['railway:signal:speed_limit_distant:turn_direction']));
  }
  if (tags['railway:signal:speed_limit:immediate'] === 'yes') {
    betweenGroups.push('iD-ormcz-signal-speed-immediate');
  }

  const bottom: string[] = [];
  for (const prefix of familyPrefixes) {
    // the combo preset's two turn_direction tags get custom placement
    // above/below instead of the generic bottom-of-stack treatment
    if (isSpeedLimitCombo && (prefix === 'railway:signal:speed_limit' || prefix === 'railway:signal:speed_limit_distant')) {
      continue;
    }
    bottom.push(...turnDirectionIcons(tags[`${prefix}:turn_direction`]));
  }
  if (isSpeedLimitCombo) {
    bottom.push(...turnDirectionIcons(tags['railway:signal:speed_limit:turn_direction']));
  }

  return [
    ...top,
    ...base.slice(0, distantCount),
    ...betweenGroups,
    ...base.slice(distantCount),
    ...bottom
  ];
}

//
// `presetPreset` decorates a given `preset` Object
// with some extra methods for searching and matching geometry
//
export function presetPreset(
  presetID: string,
  preset: Preset,
  addable?: boolean,
  allFields: Record<string, presetField> = {},
  allPresets: Record<string, presetPreset> = {},
) {
  allFields = allFields || {};
  allPresets = allPresets || {};
  let _this = <presetPreset>(<unknown>Object.assign({}, preset)); // shallow copy
  let _addable = addable || false;
  let _searchName: string;            // cache
  let _searchNameStripped: string;    // cache
  let _searchAliases: string[];         // cache
  let _searchAliasesStripped: string[]; // cache

  _this.id = presetID;

  _this.safeid = utilSafeClassName(presetID);  // for use in css classes, selectors, element ids

  // `iconStack` (not part of the upstream schema) returns every icon that
  // should currently be shown for this entity, in order - for most presets
  // just `[icon]`, but a preset with `iconStack` rules (e.g. a sign preset
  // covering several physical sign variants, each displaying its own
  // number) returns one real, number-bearing icon per variant that's
  // actually present, in the rules' own priority order. On top of that
  // "base" icon (or icon group), a handful of generic decorators get added
  // purely from the entity's own tags - see resolveDecoratedIconStack.
  const iconStackRules = (preset as { iconStack?: { key: string; variants: Record<string, string> }[] }).iconStack;
  const tagIconRules = (preset as { tagIcons?: { key: string; value?: string; icon: string }[] }).tagIcons;
  _this.iconStack = (tags?: Tags): string[] => {
    if (!tags) return _this.icon ? [_this.icon] : [];
    return resolveDecoratedIconStack(_this, tags, iconStackRules, tagIconRules);
  };

  _this.originalTerms = preset.terms || [];

  _this.originalName = preset.name || '';

  _this.originalAliases = preset.aliases || [];

  _this.originalScore = preset.matchScore || 1;

  _this.originalReference = preset.reference || {};

  _this.originalFields = (preset.fields || []);

  _this.originalMoreFields = (preset.moreFields || []);

  _this.fields = loc => resolveFields('fields', loc);

  _this.moreFields = loc => resolveFields('moreFields', loc);

  _this.tags = _this.tags || {};

  _this.addTags = _this.addTags || _this.tags;

  _this.removeTags = _this.removeTags || _this.addTags;

  _this.geometry = (_this.geometry || []);

  _this.matchGeometry = (geom) => _this.geometry.indexOf(geom) >= 0;

  _this.matchAllGeometry = (geoms) => geoms.every(_this.matchGeometry);

  _this.matchScore = (entityTags) => {
    const tags = _this.tags;
    let seen: Record<TagKey, true> = {};
    let score = 0;

    // match on tags
    for (let k in tags) {
      seen[k] = true;
      if (entityTags[k] === tags[k]) {
        score += _this.originalScore;
      } else if (tags[k] === '*' && k in entityTags) {
        score += _this.originalScore / 2;
      } else {
        return -1;
      }
    }

    // boost score for additional matches in addTags - #6802
    const addTags = _this.addTags;
    for (let k in addTags) {
      if (!seen[k] && entityTags[k] === addTags[k]) {
        score += _this.originalScore;
      }
    }

    if (_this.searchable === false) {
      score *= 0.999;
    }

    return score;
  };

  const _t: presetPreset['t'] = (scope, options) => {
    const textID = `_tagging.presets.presets.${presetID}.${scope}`;
    return t(textID, options);
  };

  _this.t_all = (scope, options) => {
    const textID = `_tagging.presets.presets.${presetID}.${scope}`;
    return localizer.t_all(textID, options);
  };

  _t.append = (scope, options) => {
    const textID = `_tagging.presets.presets.${presetID}.${scope}`;
    return t.append(textID, options);
  };
  _this.t = _t;

  _this.name = () => {
    return _this
      .t('name', { 'default': _this.originalName || presetID });
  };

  _this.nameLabel = () => {
    return _this
      .t.append('name', { 'default': _this.originalName || presetID });
  };

  _this.subtitle = () => {
      if (_this.suggestion) {
        let path = presetID.split('/');
        path.pop();  // remove brand name
        const basePreset = allPresets[path.join('/')];
        return basePreset?.name();
      }
      return null;
  };

  _this.subtitleLabel = () => {
      if (_this.suggestion) {
        let path = presetID.split('/');
        path.pop();  // remove brand name
        const basePreset = allPresets[path.join('/')];
        return basePreset?.nameLabel();
      }
      return null;
  };

  _this.aliases = () => {
    return _this
        .t_all('aliases', { 'default': _this.originalAliases });
  };

  _this.terms = () => {
    return _this
        .t_all('terms', { 'default': _this.originalTerms });
  };

  _this.searchName = () => {
    if (!_searchName) {
      _searchName = (_this.suggestion ? _this.originalName : _this.name()).toLowerCase();
    }
    return _searchName;
  };

  _this.searchNameStripped = () => {
    if (!_searchNameStripped) {
      _searchNameStripped = utilStripDiacritics(_this.searchName());
    }
    return _searchNameStripped;
  };

  _this.searchAliases = () => {
    if (!_searchAliases) {
      _searchAliases = _this.aliases().map(alias => alias.toLowerCase());
    }
    return _searchAliases;
  };

  _this.searchAliasesStripped = () => {
    if (!_searchAliasesStripped) {
      _searchAliasesStripped = _this.searchAliases();
      _searchAliasesStripped = _searchAliasesStripped.map(utilStripDiacritics);
    }
    return _searchAliasesStripped;
  };

  _this.isFallback = () => {
    const tagCount = Object.keys(_this.tags).length;
    return tagCount === 0 || (tagCount === 1 && _this.tags.hasOwnProperty('area'));
  };


  _this.addable = function(val) {
    if (!arguments.length) return _addable;
    _addable = val;
    return _this;
  } as presetPreset['addable'];


  _this.reference = () => {
    // Lookup documentation on Wikidata...
    const qid = (
      _this.tags.wikidata ||
      _this.tags['flag:wikidata'] ||
      _this.tags['brand:wikidata'] ||
      _this.tags['network:wikidata'] ||
      _this.tags['operator:wikidata']
    );
    if (qid) {
      return { qid: qid };
    }

    // Lookup documentation on OSM Wikibase...
    let key = _this.originalReference.key || Object.keys(utilObjectOmit(_this.tags, ['name']))[0];
    let value = _this.originalReference.value || _this.tags[key];

    if (value === '*') {
      return { key: key };
    } else {
      return { key: key, value: value };
    }
  };


  _this.unsetTags = (tags, geometry, ignoringKeys, skipFieldDefaults, loc) => {
    // allow manually keeping some tags
    let removeTags = ignoringKeys ? utilObjectOmit(_this.removeTags, ignoringKeys) : _this.removeTags;
    tags = utilObjectOmit(tags, Object.keys(removeTags));

    if (geometry && !skipFieldDefaults) {
      _this.fields(loc).forEach(field => {
        if (field.matchGeometry(geometry) && field.key &&
            field.default === tags[field.key] &&
            (!ignoringKeys || ignoringKeys.indexOf(field.key) === -1)) {
          delete tags[field.key];
        }
      });
    }

    delete tags.area;
    return tags;
  };


  _this.setTags = (tags, geometry, skipFieldDefaults, loc) => {
    const addTags = _this.addTags;
    tags = Object.assign({}, tags);   // shallow copy

    for (let k in addTags) {
      if (addTags[k] === '*') {
        // if this tag is ancillary, don't override an existing value since any value is okay
        if (_this.tags[k] || !tags[k]) {
          tags[k] = 'yes';
        }
      } else {
        tags[k] = addTags[k];
      }
    }

    // Add area=yes if necessary.
    // This is necessary if the geometry is already an area (e.g. user drew an area) AND any of:
    // 1. chosen preset could be either an area or a line (`barrier=city_wall`)
    // 2. chosen preset doesn't have a key in osmAreaKeys (`railway=station`),
    //    and is not an "exceptional area" tag (e.g. `waterway=dam`)
    if (!addTags.hasOwnProperty('area')) {
      delete tags.area;
      if (geometry === 'area') {
        let needsAreaTag = true;
        for (let k in addTags) {
          if (_this.geometry.indexOf('line') === -1 && k in osmAreaKeys
              || k in osmAreaKeysExceptions && addTags[k] in osmAreaKeysExceptions[k]) {
            needsAreaTag = false;
            break;
          }
        }
        if (needsAreaTag) {
          tags.area = 'yes';
        }
      }
    }

    if (geometry && !skipFieldDefaults) {
      _this.fields(loc).forEach(field => {
        if (field.matchGeometry(geometry) && field.key && !tags[field.key] && field.default) {
          tags[field.key] = field.default;
        }
      });
    }

    return tags;
  };


  _this.getParentPreset = function() {
    return allPresets[_this.id.split('/').slice(0, -1).join('/')];
  };


  // For a preset without fields, use the fields of the parent preset.
  // Replace {preset} placeholders with the fields of the specified presets.
  function resolveFields(which: 'fields' | 'moreFields', loc?: Vec2) {
    const fieldIDs = (which === 'fields' ? _this.originalFields : _this.originalMoreFields);
    let resolved = fieldIDs.map(fieldID => allFields[fieldID]);

    if (loc) {
      const validHere = locationManager.locationSetsAt(loc);
      resolved = resolved.filter(field => !field.locationSetID || validHere.has(field.locationSetID));
    }

    return resolved;
  }

  return _this;
}
