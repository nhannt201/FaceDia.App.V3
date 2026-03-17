import settingsReducer, {
  setLanguage,
  acceptDisclaimer,
  setThemeMode,
  setSensitivity,
  setReasoningEnabled,
  resetSettings,
} from '@/store/slices/settingsSlice';

describe('settingsSlice', () => {
  const initialState = {
    language: 'en' as const,
    disclaimerAccepted: false,
    themeMode: 'system' as const,
    sensitivity: 0.18,
    chatModel: 'acnoryx_standard' as const,
    aiEvalEnabled: true,
    reasoningEnabled: true,
    responseQuality: 'balanced' as const,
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

  it('setSensitivity changes sensitivity', () => {
    const state = settingsReducer(initialState, setSensitivity(0.2));
    expect(state.sensitivity).toBe(0.2);
  });

  it('setSensitivity supports ultra sensitive preset threshold', () => {
    const state = settingsReducer(initialState, setSensitivity(0.02));
    expect(state.sensitivity).toBe(0.02);
  });

  it('setReasoningEnabled changes reasoningEnabled', () => {
    const state = settingsReducer(initialState, setReasoningEnabled(true));
    expect(state.reasoningEnabled).toBe(true);
  });

  it('resetSettings restores initial state', () => {
    const modified = {
      language: 'vi' as const,
      disclaimerAccepted: true,
      themeMode: 'dark' as const,
      sensitivity: 0.3,
      chatModel: 'acnoryx_standard' as const,
      aiEvalEnabled: true,
      reasoningEnabled: true,
      responseQuality: 'quality' as const,
    };
    const state = settingsReducer(modified, resetSettings());
    expect(state).toEqual(initialState);
  });
});
