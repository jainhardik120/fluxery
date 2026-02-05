import { serve } from 'inngest/next';

import { inngest, workflowAutomation } from '@/workflow/execution/client';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [workflowAutomation],
});
