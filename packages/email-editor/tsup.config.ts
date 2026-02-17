import { defineConfig } from 'tsup';

const shared = {
  format: ['esm'] as ['esm'],
  dts: true,
  sourcemap: true,
  external: ['react', 'react-dom', '@hardik-jain/ui', '@react-email/components', 'lucide-react'],
  outDir: 'dist' as const,
  splitting: true,
  treeshake: true,
};

export default defineConfig([
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
      'render/react-email-renderer': 'src/render/react-email-renderer.tsx',
    },
    clean: true,
  },
  {
    ...shared,
    entry: {
      ui: 'src/ui.ts',
      'ui/email-editor': 'src/ui/email-editor.tsx',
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
