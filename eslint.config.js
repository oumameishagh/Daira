/* ESLint (npm run lint, ADR-003): the JavaScript recommended rules everywhere, and the React hooks rules
   (rules of hooks, exhaustive dependencies, and the React Compiler's checks) for the app's source. */
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist/', 'tests/e2e/.artifacts/', 'Daira-Design-System/']),
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, __APP_VERSION__: 'readonly' },
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    files: ['src/sw.js'],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  {
    files: ['tests/**', 'scripts/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Playwright fixtures take their dependencies as a destructured first argument, `async ({}, use)` when none.
    files: ['tests/e2e/**'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
  {
    // Until the session protocol moves into hooks (#36–#39): Session.jsx reads refs while rendering.
    // Removed by #39, which leaves no exception and no eslint-disable in the file.
    files: ['src/app/pages/Session.jsx'],
    rules: { 'react-hooks/refs': 'off', 'react-hooks/purity': 'off', 'react-hooks/set-state-in-effect': 'off' },
  },
]);
