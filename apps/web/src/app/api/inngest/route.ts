import { serve } from 'inngest/next';

import { withRequestContext } from '@/lib/request-context';
import { inngest, workflowAutomation } from '@/workflow/execution/client';

const {
  GET: RAW_GET,
  POST: RAW_POST,
  PUT: RAW_PUT,
} = serve({
  client: inngest,
  functions: [workflowAutomation],
});

const GET = withRequestContext(RAW_GET);
const POST = withRequestContext(RAW_POST);
const PUT = withRequestContext(RAW_PUT);

export { GET, POST, PUT };
