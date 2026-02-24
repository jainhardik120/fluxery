import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'core/utils': 'src/core/utils/index.ts',
    'core/node-runtime': 'src/core/node-runtime.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  outDir: 'dist',
  splitting: true,
  treeshake: true,
  clean: true,
  external: ['react', '@xyflow/react', 'inngest', 'zod'],
});
