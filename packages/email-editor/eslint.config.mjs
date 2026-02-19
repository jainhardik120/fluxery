import { dirname } from 'path';
import { fileURLToPath } from 'url';

import { config } from '@workspace/eslint-config/react-internal';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [
  ...config,
  {
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-empty-object-type': 'off',
      'import/no-useless-path-segments': 'off',
      'import/order': 'off',
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/role-has-required-aria-props': 'off',
      'no-magic-numbers': 'off',
      'react-hooks/static-components': 'off',
      'react/jsx-sort-props': 'off',
      'sonarjs/no-duplicate-string': 'off',
      'sonarjs/pseudo-random': 'off',
    },
  },
  {
    ignores: [
      'postcss.config.mjs',
      'eslint.config.mjs',
      'tsup.config.ts',
      'coverage/**',
      'dist/**',
    ],
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-console': 'off',
      'no-magic-numbers': 'off',
    },
  },
];

export default eslintConfig;
