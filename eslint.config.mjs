import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/** One lint config for the whole repo: Node rules for the server, React rules for the client. */
export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', 'server/.outbox/**'] },

  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'error',
    },
  },

  {
    files: ['server/**/*.js', 'eslint.config.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    // Node scripts; screenshots.mjs also runs snippets inside the page via puppeteer.
    files: ['tools/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },

  {
    files: ['client/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off', // small app, props are documented in JSDoc instead
    },
  },
  {
    files: ['client/*.config.js'],
    languageOptions: { globals: globals.node },
  },
];
