# @fluxery/design-system

Shared UI component package used by the Fluxery packages.

## Install

```bash
pnpm add @fluxery/design-system
```

Install the required peers in your app as well: `react`, `react-dom`, `lucide-react`. `next-themes` and `react-hook-form` are optional peers used by some components.

## Exports

- `@fluxery/design-system/components/*`
- `@fluxery/design-system/hooks/*`
- `@fluxery/design-system/lib/*`
- `@fluxery/design-system/globals.css`
- `@fluxery/design-system/postcss.config`

## CSS

Import the published stylesheet from your app's root layout or entrypoint, not through a Tailwind `@import` inside your own `globals.css`. That ensures the precompiled Fluxery utilities are bundled as-is.

```tsx
import '@fluxery/design-system/globals.css';
import './globals.css';
```
