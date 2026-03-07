import settingsReducer, {
    setLanguage,
    acceptDisclaimer,
    setThemeMode,
    resetSettings,
} from '@/store/slices/settingsSlice';

describe('settingsSlice', () => {
    const initialState = {
        language: 'en' as const,
        disclaimerAccepted: false,
        themeMode: 'system' as const,
    };

    it('returns initial state', () => {
        const state = settingsReducer(undefined, { type: 'unknown' });
        expect(state).toEqual(initialState);
    });

    it('setLanguage changes language to vi', () => {
        const state = settingsReducer(initialState, setLanguage('vi'));
        expect(state.language).toBe('vi');
    });

    it('setLanguage changes language to en', () => {
        const prev = { ...initialState, language: 'vi' as const };
        const state = settingsReducer(prev, setLanguage('en'));
        expect(state.language).toBe('en');
    });

    it('acceptDisclaimer sets disclaimerAccepted to true', () => {
        const state = settingsReducer(initialState, acceptDisclaimer());
        expect(state.disclaimerAccepted).toBe(true);
    });

    it('setThemeMode changes to dark', () => {
        const state = settingsReducer(initialState, setThemeMode('dark'));
        expect(state.themeMode).toBe('dark');
    });

    it('setThemeMode changes to light', () => {
        const state = settingsReducer(initialState, setThemeMode('light'));
        expect(state.themeMode).toBe('light');
    });

    it('setThemeMode changes to system', () => {
        const prev = { ...initialState, themeMode: 'dark' as const };
        const state = settingsReducer(prev, setThemeMode('system'));
        expect(state.themeMode).toBe('system');
    });

    it('resetSettings restores initial state', () => {
        const modified = {
            language: 'vi' as const,
            disclaimerAccepted: true,
            themeMode: 'dark' as const,
        };
        const state = settingsReducer(modified, resetSettings());
        expect(state).toEqual(initialState);
    });
});
