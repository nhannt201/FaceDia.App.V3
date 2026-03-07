module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-safe-area-context|react-native-screens|react-native-gesture-handler|react-native-linear-gradient|react-native-svg|react-native-image-picker|react-native-localize|react-native-responsive-screen|react-native-toast-message|@react-native-async-storage/async-storage|react-redux|@reduxjs/toolkit|immer|i18next|react-i18next|llama\\.rn|react-native-fs)/)',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(jpg|jpeg|png|gif|webp|svg)$': '<rootDir>/__mocks__/fileMock.js',
  },
};
