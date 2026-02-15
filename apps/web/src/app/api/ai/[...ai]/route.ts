import { workflowAIRoutes } from '@hardik-jain/workflow-editor';

import { nodeSchemas } from '@/workflow/nodes/node-schemas';

const { POST } = workflowAIRoutes({
  nodeSchemas: nodeSchemas,
});

export { POST };
