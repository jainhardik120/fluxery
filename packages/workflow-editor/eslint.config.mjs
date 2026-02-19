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
    ignores: [
      'postcss.config.mjs',
      'eslint.config.mjs',
      'tsup.config.ts',
      'src/inngest-graphql/graphql.ts',
      'coverage/**',
      'dist/**',
    ],
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      'no-console': 'off',
      'no-magic-numbers': 'off',
    },
  },
];

export default eslintConfig;
