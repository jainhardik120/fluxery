# Email Editor

`@hardik-jain/email-editor` is a drag-and-drop email builder package based on React + TypeScript + React Email.

It provides:

- A JSON document model for emails
- Nested drag-and-drop layout editing (rows, columns, sections, content blocks)
- Left component palette, center design canvas + iframe preview, and right properties panel
- React Email HTML rendering utilities
- Unit and UI test coverage

## Basic Usage

```tsx
import { EmailEditorProvider } from '@hardik-jain/email-editor/ui';
import { EmailEditor } from '@hardik-jain/email-editor/ui/email-editor';

<EmailEditorProvider onDocumentChange={(doc) => saveToApi(doc)}>
  <EmailEditor />
</EmailEditorProvider>;
```

## Development

From repo root:

```bash
pnpm --filter @hardik-jain/email-editor lint
pnpm --filter @hardik-jain/email-editor typecheck
pnpm --filter @hardik-jain/email-editor test
pnpm --filter @hardik-jain/email-editor build
```
