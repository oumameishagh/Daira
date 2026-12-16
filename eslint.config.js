/* ESLint (npm run lint, ADR-003): the JavaScript recommended rules everywhere, the React hooks rules
   (rules of hooks, exhaustive dependencies, and the React Compiler's checks) for the app's source, and
   the module boundaries of ADR-006: what each folder of src/ may import. */
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';

/* The imports a folder may not make (ADR-006), as regular expressions on the import's path. One rule per
   folder: in a flat config a later setting of the same rule replaces an earlier one, it does not add. */
const FIREBASE_SDK = { regex: '^firebase(/|$)', message: 'Only src/firebase/ imports the Firebase SDK (ADR-006).' };
const only = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });
const layer = (folders, message) => ({ regex: `(^|/)(${folders.join('|')})/`, message: `${message} (ADR-006).` });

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
  // Module boundaries (ADR-006).
  {
    files: ['src/lib/**'],
    rules: only(
      { regex: '^react(-dom)?(/|$)', message: 'src/lib/ is pure logic: no React (ADR-006).' },
      FIREBASE_SDK,
      layer(['app', 'ui', 'firebase', 'landing', 'i18n'], 'src/lib/ imports only src/lib/'),
    ),
  },
  {
    files: ['src/ui/**'],
    rules: only(FIREBASE_SDK, layer(['app', 'firebase', 'landing', 'i18n', 'lib'], 'src/ui/ imports only React and src/ui/')),
  },
  {
    files: ['src/firebase/**'],
    rules: only(layer(['app', 'ui', 'landing', 'i18n'], 'src/firebase/ imports only the SDK, React, src/lib/ and src/firebase/')),
  },
  {
    files: ['src/app/**'],
    rules: only(FIREBASE_SDK, layer(['landing'], 'The app does not import the landing')),
  },
  {
    files: ['src/app/pages/**', 'src/app/sheets/**'],
    rules: only(
      FIREBASE_SDK,
      layer(['landing'], 'The app does not import the landing'),
      { regex: '/firebase/(live|paths)\\.js$', message: 'Pages read through app/data.js and write through firebase/api.js (ADR-006, ADR-007).' },
    ),
  },
  {
    // The entry chunk (the landing's first paint): never Firebase, and the app only through app/load.js.
    files: ['src/*.{js,jsx}', 'src/landing/**', 'src/i18n/**'],
    ignores: ['src/sw.js'],
    rules: only(
      FIREBASE_SDK,
      layer(['firebase'], 'The entry chunk stays Firebase-free'),
      { regex: '(^|/)app/(?!load\\.js$)', message: 'The entry reaches the app only through app/load.js (ADR-006).' },
    ),
  },
  {
    // Playwright fixtures take their dependencies as a destructured first argument, `async ({}, use)` when none.
    files: ['tests/e2e/**'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
]);
