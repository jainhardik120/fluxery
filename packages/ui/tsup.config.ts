import { readdirSync } from 'fs';
import { defineConfig } from 'tsup';

const components = readdirSync(new URL('src/components', import.meta.url))
  .filter((f) => f.endsWith('.tsx'))
  .reduce(
    (acc, f) => {
      const name = f.replace('.tsx', '');
      acc[`components/${name}`] = `src/components/${f}`;
      return acc;
    },
    {} as Record<string, string>,
  );

export default defineConfig({
  entry: {
    ...components,
    'lib/utils': 'src/lib/utils.ts',
    'hooks/use-mobile': 'src/hooks/use-mobile.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  external: [
    'react',
    'react-dom',
    'react-hook-form',
    'next-themes',
    'class-variance-authority',
    'clsx',
    'cmdk',
    'date-fns',
    'embla-carousel-react',
    'input-otp',
    'lucide-react',
    'radix-ui',
    '@radix-ui/react-label',
    '@radix-ui/react-slot',
    'react-day-picker',
    'recharts',
    'sonner',
    'tailwind-merge',
    'vaul',
  ],
  outDir: 'dist',
  splitting: true,
  treeshake: true,
  clean: true,
  banner: {
    js: "'use client';",
  },
  esbuildOptions(options) {
    options.jsx = 'automatic';
  },
});
