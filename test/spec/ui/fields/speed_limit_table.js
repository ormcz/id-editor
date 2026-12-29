import { select as d3_select } from 'd3-selection';

describe('iD.uiFieldSpeedLimitTable', () => {
    let context;
    let selection;

    const fieldDef = {
        type: 'speedLimitTable',
        label: 'Speed Limit Signs',
        families: {
            speedLimit: {
                key: 'railway:signal:speed_limit',
                value: 'CZ-D1:rychlostnik'
            },
            distant: {
                key: 'railway:signal:speed_limit_distant',
                value: 'CZ-D1:predvestnik'
            }
        },
        rows: [
            {
                label: 'R',
                speedLimit: {
                    subtype: 'special',
                    variantValue: 'CZ-D1:rychlostnik_r'
                },
                distant: {
                    subtype: 'special',
                    variantValue: 'CZ-D1:predvestnik_r'
                }
            },
            {
                label: 'N',
                speedLimit: {
                    subtype: 'main',
                    variantValue: 'CZ-D1:rychlostnik_n'
                },
                distant: {
                    subtype: 'main',
                    variantValue: 'CZ-D1:predvestnik_n'
                }
            }
        ]
    };

    beforeEach(() => {
        context = iD.coreContext().assetPath('../dist/').init();
        selection = d3_select(document.createElement('div'));
    });

    function setup(initialTags) {
        const field = iD.presetField('speed_limit_table', fieldDef);
        const instance = iD.uiFieldSpeedLimitTable(field, context);
        selection.call(instance);

        const tags = { ...initialTags };
        instance.tags(tags);
        instance.on('change', fn => fn(tags));

        return { instance, tags };
    }

    function inputAt(rowIndex, column) {
        const row = selection.selectAll('tbody tr').nodes()[rowIndex];
        return d3_select(row).select(`input[data-column="${column}"]`);
    }

    it('removes railway:signal:speed_limit when the last current speed is removed and a distant speed remains', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik',
            'railway:signal:speed_limit:main': 'CZ-D1:rychlostnik_n',
            'railway:signal:speed_limit:main:speed': '80',
            'railway:signal:speed_limit:main:form': 'sign',
            'railway:signal:speed_limit_distant': 'CZ-D1:predvestnik',
            'railway:signal:speed_limit_distant:main': 'CZ-D1:predvestnik_n',
            'railway:signal:speed_limit_distant:main:speed': '60',
            'railway:signal:speed_limit_distant:main:form': 'sign'
        });

        const input = inputAt(1, 'speedLimit');
        iD.utilGetSetValue(input, '');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main:speed']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main:form']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant']).toBe('CZ-D1:predvestnik');
        expect(tags['railway:signal:speed_limit_distant:main:speed']).toBe('60');
    });

    it('removes railway:signal:speed_limit_distant when the last distant speed is removed and a current speed remains', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik',
            'railway:signal:speed_limit:main': 'CZ-D1:rychlostnik_n',
            'railway:signal:speed_limit:main:speed': '80',
            'railway:signal:speed_limit:main:form': 'sign',
            'railway:signal:speed_limit_distant': 'CZ-D1:predvestnik',
            'railway:signal:speed_limit_distant:main': 'CZ-D1:predvestnik_n',
            'railway:signal:speed_limit_distant:main:speed': '60',
            'railway:signal:speed_limit_distant:main:form': 'sign'
        });

        const input = inputAt(1, 'distant');
        iD.utilGetSetValue(input, '');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit_distant']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant:main']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant:main:speed']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant:main:form']).toBeUndefined();
        expect(tags['railway:signal:speed_limit']).toBe('CZ-D1:rychlostnik');
        expect(tags['railway:signal:speed_limit:main:speed']).toBe('80');
    });

    it('keeps railway:signal:speed_limit when another current speed still remains', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik',
            'railway:signal:speed_limit:special': 'CZ-D1:rychlostnik_r',
            'railway:signal:speed_limit:special:speed': '100',
            'railway:signal:speed_limit:special:form': 'sign',
            'railway:signal:speed_limit:main': 'CZ-D1:rychlostnik_n',
            'railway:signal:speed_limit:main:speed': '80',
            'railway:signal:speed_limit:main:form': 'sign',
            'railway:signal:speed_limit_distant': 'CZ-D1:predvestnik',
            'railway:signal:speed_limit_distant:main': 'CZ-D1:predvestnik_n',
            'railway:signal:speed_limit_distant:main:speed': '60',
            'railway:signal:speed_limit_distant:main:form': 'sign'
        });

        const input = inputAt(0, 'speedLimit');
        iD.utilGetSetValue(input, '');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit']).toBe('CZ-D1:rychlostnik');
        expect(tags['railway:signal:speed_limit:special']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main:speed']).toBe('80');
    });

    it('keeps railway:signal:speed_limit when removing the last value in the entire table', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik',
            'railway:signal:speed_limit:main': 'CZ-D1:rychlostnik_n',
            'railway:signal:speed_limit:main:speed': '80',
            'railway:signal:speed_limit:main:form': 'sign'
        });

        const input = inputAt(1, 'speedLimit');
        iD.utilGetSetValue(input, '');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit']).toBe('CZ-D1:rychlostnik');
        expect(tags['railway:signal:speed_limit:main']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main:speed']).toBeUndefined();
        expect(tags['railway:signal:speed_limit:main:form']).toBeUndefined();
    });

    it('keeps railway:signal:speed_limit_distant when removing the last value in the entire table', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit_distant': 'CZ-D1:predvestnik',
            'railway:signal:speed_limit_distant:main': 'CZ-D1:predvestnik_n',
            'railway:signal:speed_limit_distant:main:speed': '60',
            'railway:signal:speed_limit_distant:main:form': 'sign'
        });

        const input = inputAt(1, 'distant');
        iD.utilGetSetValue(input, '');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit_distant']).toBe('CZ-D1:predvestnik');
        expect(tags['railway:signal:speed_limit_distant:main']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant:main:speed']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant:main:form']).toBeUndefined();
    });

    it('removes stale marker tag of the other family on any edit when at least one value is present', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik',
            'railway:signal:speed_limit_distant': 'CZ-D1:predvestnik'
        });

        const input = inputAt(1, 'distant');
        iD.utilGetSetValue(input, '60');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant']).toBe('CZ-D1:predvestnik');
        expect(tags['railway:signal:speed_limit_distant:main:speed']).toBe('60');
    });

    it('replaces speed_limit marker with speed_limit_distant when entering a distant speed on an empty rychlostnik', () => {
        const { tags } = setup({
            railway: 'signal',
            'railway:signal:speed_limit': 'CZ-D1:rychlostnik'
        });

        const input = inputAt(1, 'distant');
        iD.utilGetSetValue(input, '60');
        input.dispatch('change');

        expect(tags['railway:signal:speed_limit']).toBeUndefined();
        expect(tags['railway:signal:speed_limit_distant']).toBe('CZ-D1:predvestnik');
        expect(tags['railway:signal:speed_limit_distant:main:speed']).toBe('60');
    });
});
