import { defineConfig } from 'tsup';

const shared = {
  format: ['esm'] as ['esm'],
  dts: true,
  sourcemap: true,
  external: [
    'react',
    'react-dom',
    '@hardik-jain/ui',
    '@xyflow/react',
    '@tanstack/react-query',
    '@ai-sdk/react',
    'ai',
    '@dagrejs/dagre',
    'elkjs',
    'fast-deep-equal',
    'graphql',
    'graphql-request',
    'html-to-image',
    'inngest',
    'lucide-react',
    'monaco-editor',
    '@monaco-editor/react',
    'png-chunks-encode',
    'png-chunks-extract',
    'quickjs-emscripten',
    'sucrase',
    'zod',
    'date-fns',
  ],
  outDir: 'dist' as const,
  splitting: true,
  treeshake: true,
};

export default defineConfig([
  // Server/shared code - no 'use client' banner
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
      'core/utils': 'src/core/utils/index.ts',
      'core/node-runtime': 'src/core/node-runtime.ts',
      'triggers/index': 'src/triggers/index.ts',
    },
    clean: true,
  },
  // Client UI code - needs 'use client' banner
  {
    ...shared,
    entry: {
      ui: 'src/ui.ts',
      'ui/flow-editor': 'src/ui/flow-editor.tsx',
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
