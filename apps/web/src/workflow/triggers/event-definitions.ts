import { z } from 'zod';

import type { EventTriggerDefinitions } from '@fluxery/plugins/triggers';

export const workflowEventDefinitions = {
  'user.created': {
    dataSchema: z.object({
      userId: z.string(),
      email: z.email(),
    }),
  },
} as const satisfies EventTriggerDefinitions;
