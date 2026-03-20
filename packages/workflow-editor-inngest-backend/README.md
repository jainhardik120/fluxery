# @fluxery/inngest

Inngest-specific adapters for serving workflow routes and executing workflows.

## Install

```bash
pnpm add @fluxery/inngest @fluxery/core
```

Install the required peers in your app as well: `inngest` and `zod`.

## Exports

- `automation`
- `inngestPlugin`
- `InferContext`

## Example

```ts
import { automation, inngestPlugin } from '@fluxery/inngest';

const workflowRoutePlugin = inngestPlugin(inngest, functions);

const runner = automation({
  getWorkflowData,
  nodeFunctions,
  nodeSchemas,
});
```
