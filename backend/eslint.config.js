const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**'] },
  { files: ['**/*.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'error', 'no-unreachable': 'error',
      'no-dupe-keys': 'error', 'no-constant-condition': 'error', eqeqeq: ['error', 'always'] },
  },
];
