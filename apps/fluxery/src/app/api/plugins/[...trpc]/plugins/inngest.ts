import { inngestPlugin } from '@fluxery/inngest';

import { inngest, workflowAutomation } from '@/workflow/execution/client';

export const createInngestApiPlugin = () => inngestPlugin(inngest, [workflowAutomation]);
