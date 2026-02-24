import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'triggers/index': 'src/triggers/index.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  outDir: 'dist',
  splitting: true,
  treeshake: true,
  clean: true,
  external: ['inngest', 'zod', '@hardik-jain/workflow-editor-core', 'graphql', 'graphql-request'],
});
