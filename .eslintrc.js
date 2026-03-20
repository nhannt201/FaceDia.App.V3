module.exports = {
  root: true,
  globals: {
    AbortController: 'readonly',
    AbortSignal: 'readonly',
    DOMException: 'readonly',
    btoa: 'readonly',
    atob: 'readonly',
  },
  extends: [
    '@react-native',
    'eslint:recommended',
    'plugin:prettier/recommended',
  ],
  rules: {
    'no-unused-vars': 'off',
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    'react-native/no-inline-styles': 'off',
  },
};
