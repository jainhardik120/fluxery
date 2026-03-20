# @fluxery/ui

React UI primitives for rendering and wiring Fluxery editors.

## Install

```bash
pnpm add @fluxery/ui @fluxery/design-system
```

Install the required peers in your app as well: `react`, `react-dom`, `@xyflow/react`, `@tanstack/react-query`, `@trpc/client`, `@trpc/tanstack-react-query`, `superjson`, `lucide-react`, and `zod`.

## Exports

- `@fluxery/ui`
- `@fluxery/ui/flow-editor`
- `@fluxery/ui/styles.css`
- `@fluxery/ui/internal/*`

## Example

```tsx
import '@fluxery/design-system/globals.css';
import {
  FlowContextProvider,
  FlowEditorContainer,
  FlowEditorCore,
  FlowEditorTopRightPanel,
} from '@fluxery/ui';
import '@fluxery/ui/styles.css';

export function EditorScreen() {
  return (
    <FlowContextProvider {...flowContext}>
      <FlowEditorContainer>
        <FlowEditorCore>
          <FlowEditorTopRightPanel />
        </FlowEditorCore>
      </FlowEditorContainer>
    </FlowContextProvider>
  );
}
```

If your app uses Tailwind v4, import the Fluxery CSS files from the root layout or entrypoint instead of re-importing them through your own Tailwind stylesheet. That keeps the package utilities from being pruned during the consumer build.
