import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', 'node_modules/**', 'english-command/**', 'docs/**', 'apps/web/e2e/**', 'apps/web/public/sw.js'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
    },
  },
  { files: ['apps/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
  {
    files: ['tools/**/*.ts', 'vitest.config.ts', '*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Engine purity: no non-determinism, no I/O, no imports from apps/.
    files: ['packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use rng.fork(...) from state.' },
        { object: 'Date', property: 'now', message: 'Engine is time-pure; take dates as input.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'new Date() without an argument is forbidden in engine.',
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'No network in engine.' },
        { name: 'localStorage', message: 'No storage in engine.' },
        { name: 'sessionStorage', message: 'No storage in engine.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/apps/**', '@ipg/web', '@ipg/web/*'],
              message: 'Engine must not import from apps/.',
            },
          ],
        },
      ],
    },
  },
);
