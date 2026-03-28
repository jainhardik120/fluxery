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

const dataTableComponents = readdirSync(new URL('src/components/data-table', import.meta.url))
  .filter((f) => (f.endsWith('.ts') || f.endsWith('.tsx')) && !f.endsWith('.d.ts'))
  .reduce(
    (acc, f) => {
      const name = f.replace(/\.(ts|tsx)$/, '');
      acc[`components/data-table/${name}`] = `src/components/data-table/${f}`;
      return acc;
    },
    {} as Record<string, string>,
  );

const libs = readdirSync(new URL('src/lib', import.meta.url))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  .reduce(
    (acc, f) => {
      const name = f.replace('.ts', '');
      acc[`lib/${name}`] = `src/lib/${f}`;
      return acc;
    },
    {} as Record<string, string>,
  );

const hooks = readdirSync(new URL('src/hooks', import.meta.url))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  .reduce(
    (acc, f) => {
      const name = f.replace('.ts', '');
      acc[`hooks/${name}`] = `src/hooks/${f}`;
      return acc;
    },
    {} as Record<string, string>,
  );

export default defineConfig({
  entry: {
    ...components,
    ...dataTableComponents,
    ...libs,
    ...hooks,
  },
  format: ['esm'],
  dts: false,
  sourcemap: true,
  external: [
    '@dnd-kit/core',
    '@dnd-kit/modifiers',
    '@dnd-kit/sortable',
    '@dnd-kit/utilities',
    'react',
    'react-dom',
    'react-hook-form',
    'next-themes',
    '@tanstack/react-table',
    'class-variance-authority',
    'clsx',
    'cmdk',
    'date-fns',
    'embla-carousel-react',
    'input-otp',
    'lucide-react',
    'motion',
    'nuqs',
    'nuqs/server',
    'radix-ui',
    '@radix-ui/react-label',
    '@radix-ui/react-slot',
    'react-day-picker',
    'recharts',
    'sonner',
    'tailwind-merge',
    'vaul',
    'zod',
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
