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
