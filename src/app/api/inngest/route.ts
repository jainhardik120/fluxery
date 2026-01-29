import { serve } from 'inngest/next';

import { inngest } from '@/workflow/execution/client';
import workflowAutomation from '@/workflow/execution/workflowAutomation';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [workflowAutomation],
});
