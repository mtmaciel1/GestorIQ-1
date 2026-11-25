import js from '@eslint/js';
import globals from 'globals';
import hooks from 'eslint-plugin-react-hooks';
import react from 'eslint-plugin-react';

export default [
  { ignores: ['dist/**', 'playwright-report/**', 'test-results/**'] },
  { files: ['**/*.js', '**/*.jsx'], languageOptions: {
    globals: { ...globals.browser, ...globals.node },
    parserOptions: { ecmaFeatures: { jsx: true } },
  }, plugins: { 'react-hooks': hooks, react }, rules: { ...js.configs.recommended.rules, ...hooks.configs.recommended.rules,
    'react/jsx-uses-vars': 'error',
  } },
];
