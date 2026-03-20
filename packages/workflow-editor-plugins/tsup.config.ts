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
      'ai/index': 'src/ai/index.ts',
      'backup-restore/index': 'src/backup-restore/index.ts',
      'code-runner/index': 'src/code-runner/index.ts',
      'cron-builder/index': 'src/cron-builder/index.ts',
      'layout/index': 'src/layout/index.ts',
      'runs/index': 'src/runs/index.ts',
      'triggers/index': 'src/triggers/index.ts',
    },
    clean: true,
    esbuildOptions(options) {
      options.jsx = 'automatic';
    },
  },
]);
