/* eslint-disable no-undef */

// Mock NativeModules
jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');
  RN.NativeModules.AcneModelModule = {
    loadModels: jest.fn().mockResolvedValue(true),
    runInference: jest.fn().mockResolvedValue(
      JSON.stringify({
        details: [
          {
            box: { x: 100, y: 100, w: 50, h: 50, conf: 0.9 },
            classifications: [{ type: 'papule', percent: 0.85 }],
          },
        ],
      }),
    ),
  };
  RN.NativeModules.KeepScreenOnModule = {
    setEnabled: jest.fn().mockResolvedValue(true),
  };
  RN.NativeModules.DeviceInfoModule = {
    getMemoryInfo: jest.fn().mockResolvedValue({
      totalMemMB: 4096,
      availMemMB: 2048,
      lowMemory: false,
      cpuCores: 8,
    }),
  };
  RN.NativeModules.KeyProvider = {
    k: 'TestKey',
    p: 'ENC1:',
    b: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
    s: 17,
    getConstants: () => ({
      k: 'TestKey',
      p: 'ENC1:',
      b: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
      s: 17,
    }),
  };
  return RN;
});

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(key => Promise.resolve(store[key] ?? null)),
      setItem: jest.fn((key, value) => {
        store[key] = value;
        return Promise.resolve();
      }),
      removeItem: jest.fn(key => {
        delete store[key];
        return Promise.resolve();
      }),
      multiRemove: jest.fn(keys => {
        keys.forEach(k => delete store[k]);
        return Promise.resolve();
      }),
      getAllKeys: jest.fn(() => Promise.resolve(Object.keys(store))),
      clear: jest.fn(() => {
        Object.keys(store).forEach(k => delete store[k]);
        return Promise.resolve();
      }),
      _store: store,
    },
  };
});

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }) => children,
}));

// Mock react-navigation
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
  NavigationContainer: ({ children }) => children,
}));

jest.mock('@react-navigation/stack', () => ({
  createStackNavigator: () => ({ Screen: () => null, Navigator: () => null }),
}));

// Mock react-native-localize
jest.mock('react-native-localize', () => ({
  getLocales: () => [{ languageCode: 'en', countryCode: 'US' }],
  findBestLanguageTag: () => ({ languageTag: 'en', isRTL: false }),
}));

// Mock react-native-image-picker
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

// Mock react-native-linear-gradient
jest.mock('react-native-linear-gradient', () => 'LinearGradient');

// Mock react-native-toast-message
jest.mock('react-native-toast-message', () => ({
  show: jest.fn(),
}));

// Mock i18n
jest.mock('@/i18n', () => ({
  __esModule: true,
  default: {
    language: 'en',
    changeLanguage: jest.fn(),
    t: key => key,
  },
}));

// Mock llama.rn
jest.mock('llama.rn', () => ({
  initLlama: jest.fn().mockResolvedValue({
    completion: jest.fn().mockResolvedValue({ text: 'Mock AI response' }),
    release: jest.fn().mockResolvedValue(undefined),
  }),
}));

// Mock react-native-fs
jest.mock('react-native-fs', () => ({
  DocumentDirectoryPath: '/mock/documents',
  exists: jest.fn().mockResolvedValue(false),
  readDir: jest.fn().mockResolvedValue([]),
  readFile: jest.fn().mockResolvedValue(''),
  writeFile: jest.fn().mockResolvedValue(undefined),
  unlink: jest.fn().mockResolvedValue(undefined),
  stat: jest.fn().mockResolvedValue({ size: 0 }),
  moveFile: jest.fn().mockResolvedValue(undefined),
  downloadFile: jest.fn().mockReturnValue({
    jobId: 1,
    promise: Promise.resolve({ statusCode: 200, bytesWritten: 1000 }),
  }),
  stopDownload: jest.fn(),
}));

// Mock useColorScheme
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn().mockReturnValue('light'),
}));
