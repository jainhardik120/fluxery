# @fluxery/core

Runtime primitives and validation helpers for the Fluxery package set.

## Install

```bash
pnpm add @fluxery/core
```

## Exports

- `@fluxery/core`
- `@fluxery/core/utils`
- `@fluxery/core/node-runtime`

## Highlights

- Shared workflow types and plugin contracts
- Workflow validation helpers
- Schema conversion and runtime utilities

## Example

```ts
import { validateWorkflow, type WorkflowData } from '@fluxery/core';

const workflow: WorkflowData = {
  edges: [],
  nodes: [],
};

const result = validateWorkflow(workflow.nodes, workflow.edges, nodeSchemas, asyncNodeTypes);
```
