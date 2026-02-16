# Workflow Editor

`@hardik-jain/workflow-editor` is a React + TypeScript workflow engine/editor package.

It provides:

- Runtime schema resolution and node execution primitives
- Validation for workflows and connections
- A ReactFlow-based editor UI with sidebar tabs (nodes, info, runs)
- Optional AI-assisted workflow generation route helpers

## Package Layout

`src/index.ts`

- Main runtime/export surface for consumers

`src/ui.ts`

- UI entry exports (`FlowContextProvider`, editor UI components)

`src/core/`

- Runtime, schema, and validation building blocks

`src/nodes/`

- Built-in node handler implementations

`src/ui/`

- Editor UI, context provider, sidebar, node renderers, and controls

`src/_tests/`

- Unit and UI tests (organized by domain under `ui/` for new coverage)

## Architecture Notes

### 1. Context Boundaries

The editor uses `FlowContextProvider` (`src/ui/flow-context.tsx`) as the integration boundary.

Current pattern:

- Container components read from context (`useFlow`, `useSidebar`)
- Presentational components accept explicit props and callbacks

This keeps lower-level UI testable and reduces hidden coupling.

### 2. Workflow Data Shape

When persisting/exporting workflows, use:

- `serializeWorkflowData` from `src/ui/workflow-data-utils.ts`

This centralizes data normalization for:

- `onDataChange` persistence
- JSON export
- Image export metadata embedding

### 3. Node Schema Resolution

Use `resolveNodeSchemaState` / `useNodeSchemaData` from:

- `src/ui/sidebar/use-node-schema.ts`

This provides deterministic, testable derivation for:

- Inputs resolved via edges
- Inputs resolved via configuration
- Inputs available for configuration

without forcing direct context reads.

## Basic Usage

```tsx
import { FlowContextProvider } from '@hardik-jain/workflow-editor/ui';
import {
  FlowEditorContainer,
  FlowEditorCore,
  FlowEditorSidebar,
  SidebarNodesTab,
  SidebarInfoTab,
  SidebarRunsTab,
} from '@hardik-jain/workflow-editor/ui/flow-editor';

<FlowContextProvider
  workflowId={workflowId}
  nodeSchemas={nodeSchemas}
  nodeHandlers={nodeHandlers}
  initialData={workflowData}
  setRunId={setRunId}
  getRuns={getRuns}
  getRunDetails={getRunDetails}
  getNodeRunDetails={getNodeRunDetails}
  getTraceResult={getTraceResult}
>
  <FlowEditorContainer>
    <FlowEditorCore theme="light" />
    <FlowEditorSidebar>
      <SidebarNodesTab aiRoute="/api/ai" />
      <SidebarInfoTab />
      <SidebarRunsTab />
    </FlowEditorSidebar>
  </FlowEditorContainer>
</FlowContextProvider>;
```

## Development Commands

From repo root:

```bash
pnpm --filter @hardik-jain/workflow-editor lint
pnpm --filter @hardik-jain/workflow-editor typecheck
pnpm --filter @hardik-jain/workflow-editor test
pnpm --filter @hardik-jain/workflow-editor build
```

## Testing Guidance

- Prefer pure helper tests for schema/run/filter logic.
- For UI tests, use container-level mocks for `useFlow` and assert rendered behavior.
- Keep tests colocated under `src/_tests/ui/*` for UI concerns and `src/_tests/*` for core/runtime.

## Extending Nodes

To add a new node type:

1. Add schema/handler entry to your app-level `nodeSchemas` / `nodeHandlers`.
2. Ensure input/output schema and category/description are defined.
3. Add runtime tests for handler behavior.
4. Add UI tests if the node introduces non-trivial configuration fields.
