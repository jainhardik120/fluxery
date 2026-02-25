import { createAPI } from '@hardik-jain/workflow-editor-core';
import { inngestPlugin } from '@hardik-jain/workflow-editor-inngest-backend';
import { runsPlugin } from '@hardik-jain/workflow-editor-plugins';

import { inngest, workflowAutomation } from '@/workflow/execution/client';

const { handler } = createAPI({
  endpoint: '/api/plugins',
  plugins: [runsPlugin, inngestPlugin(inngest, [workflowAutomation])],
  createContext: () => ({}),
});

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
