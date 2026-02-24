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
    '@dagrejs/dagre',
    'elkjs',
    'fast-deep-equal',
    'html-to-image',
    'lucide-react',
    'png-chunks-encode',
    'png-chunks-extract',
    'zod',
    'date-fns',
    'cronstrue',
    '@hardik-jain/workflow-editor-core',
    '@hardik-jain/workflow-editor-inngest-backend',
  ],
  outDir: 'dist' as const,
  splitting: true,
  treeshake: true,
};

export default defineConfig([
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
    },
    clean: true,
    banner: {
      js: "'use client';",
    },
  },
  {
    ...shared,
    entry: {
      'flow-editor': 'src/flow-editor.tsx',
      'ui/flow-context': 'src/ui/flow-context.tsx',
      'ui/sidebar/sidebar-context': 'src/ui/sidebar/sidebar-context.tsx',
      'ui/sidebar/use-node-schema': 'src/ui/sidebar/use-node-schema.ts',
      'ui/nodes/labeled-handle': 'src/ui/nodes/labeled-handle.tsx',
      'ui/nodes/schema-node-shell': 'src/ui/nodes/schema-node-shell.tsx',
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
