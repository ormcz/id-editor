export * from './check';
export * from './check_variant';
export * from './combo';
export * from './input';
export * from './access';
export * from './address';
export * from './directional_combo';
export * from './incline';
export * from './incline_down';
export * from './localized';
export * from './radio_variant';
export * from './roadheight';
export * from './roadspeed';
export * from './speed_limit_table';
export * from './radio';
export * from './restrictions';
export * from './textarea';
export * from './wikidata';
export * from './wikipedia';

import {
    uiFieldCheck,
    uiFieldDefaultCheck,
    uiFieldOnewayCheck
} from './check';

import {
    uiFieldCombo,
    uiFieldManyCombo,
    uiFieldMultiCombo,
    uiFieldNetworkCombo,
    uiFieldSemiCombo,
    uiFieldTypeCombo
} from './combo';

import {
    uiFieldColour,
    uiFieldEmail,
    uiFieldIdentifier,
    uiFieldInteger,
    uiFieldNumber,
    uiFieldSchedule,
    uiFieldTel,
    uiFieldText,
    uiFieldUrl
} from './input';

import {
    uiFieldRadio,
    uiFieldStructureRadio
} from './radio';

import { uiFieldAccess } from './access';
import { uiFieldAddress } from './address';
import { uiFieldCheckVariant } from './check_variant';
import { uiFieldDirectionalCombo } from './directional_combo';
import { uiFieldIncline } from './incline';
import { uiFieldInclineDown } from './incline_down';
import { uiFieldLocalized } from './localized';
import { uiFieldRadioVariant } from './radio_variant';
import { uiFieldRoadheight } from './roadheight';
import { uiFieldRoadspeed } from './roadspeed';
import { uiFieldSpeedLimitTable } from './speed_limit_table';
import { uiFieldRestrictions } from './restrictions';
import { uiFieldTextarea } from './textarea';
import { uiFieldWikidata } from './wikidata';
import { uiFieldWikipedia } from './wikipedia';

export var uiFields = {
    access: uiFieldAccess,
    address: uiFieldAddress,
    check: uiFieldCheck,
    checkVariant: uiFieldCheckVariant,
    colour: uiFieldColour,
    combo: uiFieldCombo,
    cycleway: uiFieldDirectionalCombo,
    date: uiFieldText,
    defaultCheck: uiFieldDefaultCheck,
    directionalCombo: uiFieldDirectionalCombo,
    email: uiFieldEmail,
    identifier: uiFieldIdentifier,
    incline: uiFieldIncline,
    inclineDown: uiFieldInclineDown,
    integer: uiFieldInteger,
    localized: uiFieldLocalized,
    manyCombo: uiFieldManyCombo,
    multiCombo: uiFieldMultiCombo,
    networkCombo: uiFieldNetworkCombo,
    number: uiFieldNumber,
    onewayCheck: uiFieldOnewayCheck,
    radio: uiFieldRadio,
    radioVariant: uiFieldRadioVariant,
    restrictions: uiFieldRestrictions,
    roadheight: uiFieldRoadheight,
    roadspeed: uiFieldRoadspeed,
    schedule: uiFieldSchedule,
    semiCombo: uiFieldSemiCombo,
    speedLimitTable: uiFieldSpeedLimitTable,
    structureRadio: uiFieldStructureRadio,
    tel: uiFieldTel,
    text: uiFieldText,
    textarea: uiFieldTextarea,
    typeCombo: uiFieldTypeCombo,
    url: uiFieldUrl,
    wikidata: uiFieldWikidata,
    wikipedia: uiFieldWikipedia
};
