import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  outDir: 'dist',
  splitting: true,
  treeshake: true,
  clean: true,
  external: [
    'react',
    'react-dom',
    '@hardik-jain/ui',
    '@xyflow/react',
    'lucide-react',
    'zod',
    '@hardik-jain/workflow-editor-core',
    '@hardik-jain/workflow-editor-ui',
  ],
});
