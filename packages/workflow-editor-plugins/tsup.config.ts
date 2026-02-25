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
    '@monaco-editor/react',
    'monaco-editor',
    'cronstrue',
    'date-fns',
    'graphql-request',
    'html-to-image',
    'png-chunks-encode',
    'png-chunks-extract',
    'quickjs-emscripten',
    'sucrase',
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
      'triggers/index': 'src/triggers/index.ts',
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
