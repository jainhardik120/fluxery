import path from 'path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@workflow-editor': path.resolve(__dirname, './src'),
      '@workspace/ui': path.resolve(__dirname, '../ui/src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./src/_tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'dist/', '**/*.config.{ts,js}', '**/*.d.ts', '**/types.ts'],
    },
    css: false,
  },
});
