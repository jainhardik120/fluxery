import { aiPlugin } from '@fluxery/plugins/ai';

import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';

export const createAiApiPlugin = () =>
  aiPlugin({
    nodeHandlers,
    nodeSchemas,
  });
