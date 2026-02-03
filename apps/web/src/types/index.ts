import { z } from 'zod';

export const createFlowSchema = z.object({
  name: z.string(),
});
