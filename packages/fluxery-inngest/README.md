# @fluxery/inngest

Inngest-specific adapters for serving workflow routes and executing workflows.

## Install

```bash
pnpm add @fluxery/inngest @fluxery/core inngest zod
```

## Exports

- `automation`
- `inngestPlugin`
- `InferContext`

## Example

```ts
import { automation, inngestPlugin } from '@fluxery/inngest';

const workflowRoutePlugin = inngestPlugin(inngest, functions);

const workflowAutomation = inngest.createFunction(
  { id: 'trigger-workflow', triggers: [{ event: 'workflow-automation' }] },
  async (context) =>
    automation(
      context,
      nodeSchemas,
      nodeFunctions,
      (data) => ({ workflowId: data.workflowId as string }),
      ({ workflowId }) => getWorkflowData(workflowId),
    ),
);
```
