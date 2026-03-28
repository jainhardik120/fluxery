import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['esm'],
  dts: false,
  sourcemap: true,
  outDir: 'dist',
  splitting: true,
  treeshake: true,
  clean: true,
  external: [
    'react',
    'react-dom',
    '@fluxery/design-system',
    '@xyflow/react',
    'lucide-react',
    'zod',
    '@fluxery/core',
    '@fluxery/ui',
  ],
});
