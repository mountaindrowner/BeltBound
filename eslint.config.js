import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'public/assets/', 'artifacts/', 'node_modules/', 'coverage/', '.claude/worktrees/'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Concept pages under docs/design are plain browser scripts published as artifacts.
    files: ['docs/design/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: Object.fromEntries(['window', 'document', 'Image', 'ResizeObserver', 'addEventListener', 'innerWidth', 'matchMedia', 'performance', 'requestAnimationFrame', 'setInterval', 'console'].map((g) => [g, 'readonly'])),
    },
  },
  {
    // Domain is pure simulation: no renderer, DOM, storage or platform imports (masterplan §05.1).
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'src/domain must not depend on the renderer.' }],
          patterns: [{ group: ['**/render/**', '**/ui/**', '**/platform/**', '**/app/**', 'node:*'], message: 'src/domain must stay pure.' }],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'performance', 'Date', 'navigator'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use the injected RandomSource.' }],
    },
  },
);
