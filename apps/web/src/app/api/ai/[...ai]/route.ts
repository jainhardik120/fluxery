import { workflowAIRoutes } from '@hardik-jain/workflow-editor-plugins';

import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';

const { POST } = workflowAIRoutes({
  nodeHandlers: nodeHandlers,
  nodeSchemas: nodeSchemas,
});

export { POST };
