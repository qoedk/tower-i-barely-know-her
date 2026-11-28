import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['.worktrees', '.claude', 'dist', 'node_modules', 'playwright-report', 'test-results', 'docs', 'public', 'coverage'] },
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // §18.2: the simulation is pure. No rendering, DOM, UI or audio imports, no ambient randomness or clocks.
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*', 'preact', 'preact/*', '@preact/*'], message: 'src/sim must stay pure.' },
            { group: ['**/render/**', '**/ui/**', '**/audio/**', '**/app/**', '**/meta/**', '**/save/**'], message: 'src/sim may only import from src/sim and src/data.' },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'performance', 'localStorage'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng.' },
        { object: 'Date', property: 'now', message: 'The sim has no wall clock.' },
      ],
    },
  },
);
