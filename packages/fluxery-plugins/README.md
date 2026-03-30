# @fluxery/plugins

Optional Fluxery features published as focused subpath modules. Import the specific subpaths you
use; this package does not expose a root entrypoint.

## Install

```bash
pnpm add @fluxery/plugins @fluxery/ui @fluxery/design-system
```

Install the required peers in your app as well: `react`, `react-dom`, `@xyflow/react`, `@tanstack/react-query`, `lucide-react`, and `zod`. The `/ai` subpath also expects `ai` and `@ai-sdk/react`.

## Subpaths

- `@fluxery/plugins/ai`
- `@fluxery/plugins/backup-restore`
- `@fluxery/plugins/blocks`
- `@fluxery/plugins/code-runner`
- `@fluxery/plugins/cron-builder`
- `@fluxery/plugins/layout`
- `@fluxery/plugins/runs`
- `@fluxery/plugins/triggers`
- `@fluxery/plugins/styles.css`

## Example

```ts
import { AutoLayoutButton } from '@fluxery/plugins/layout';
import { runsPlugin } from '@fluxery/plugins/runs';
```
