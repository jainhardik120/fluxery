import { defineConfig } from 'tsup';

const shared = {
  format: ['esm'] as ['esm'],
  dts: false,
  sourcemap: true,
  external: [
    'react',
    'react-dom',
    '@fluxery/design-system',
    '@xyflow/react',
    '@tanstack/react-query',
    '@trpc/client',
    '@trpc/tanstack-react-query',
    '@dagrejs/dagre',
    'elkjs',
    'fast-deep-equal',
    'lucide-react',
    'superjson',
    'zod',
    '@fluxery/core',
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
      'ui/nodes/handles-renderer': 'src/ui/nodes/handles-renderer.tsx',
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
