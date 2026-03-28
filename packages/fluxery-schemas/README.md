# @fluxery/schemas

Built-in node schemas, handlers, and function packs for common workflow nodes.

## Install

```bash
pnpm add @fluxery/schemas @fluxery/ui @fluxery/design-system
```

Install the required peers in your app as well: `react`, `react-dom`, `@xyflow/react`, `lucide-react`, and `zod`.

## Highlights

- Arithmetic, conditional, string, array, logic, and date-time node packs
- HTTP node schemas and functions
- Merge and object composition handlers

## Example

```ts
import {
  ArithmeticNodeFunctions,
  ArithmeticNodeSchemas,
  ConditionalNodeFunctions,
  ConditionalNodeSchemas,
} from '@fluxery/schemas';

const nodeSchemas = {
  ...ArithmeticNodeSchemas,
  ...ConditionalNodeSchemas,
};

const nodeFunctions = {
  ...ArithmeticNodeFunctions,
  ...ConditionalNodeFunctions,
};
```
