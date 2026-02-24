import { defineConfig } from 'tsup';

const shared = {
  format: ['esm'] as ['esm'],
  dts: true,
  sourcemap: true,
  outDir: 'dist' as const,
  splitting: true,
  treeshake: true,
  external: [
    'react',
    'react-dom',
    '@hardik-jain/ui',
    '@tanstack/react-query',
    '@xyflow/react',
    'lucide-react',
    'zod',
    'ai',
    '@hardik-jain/workflow-editor-core',
    '@hardik-jain/workflow-editor-ui',
    '@hardik-jain/workflow-editor-inngest-backend',
  ],
};

export default defineConfig([
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
    },
    clean: true,
  },
  {
    ...shared,
    entry: {
      'ui/index': 'src/ui/index.ts',
    },
    clean: false,
    banner: {
      js: "'use client';",
    },
    esbuildOptions(options) {
      options.jsx = 'automatic';
    },
  },
]);
