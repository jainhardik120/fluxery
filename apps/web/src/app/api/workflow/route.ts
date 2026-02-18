import { z } from 'zod';

import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';
import {
  toWorkflowTriggerContext,
  workflowTriggerInvocationInputSchema,
} from '@/workflow/triggers/types';

const inputSchema = z.object({
  id: z.uuid(),
  trigger: workflowTriggerInvocationInputSchema.optional(),
});

export const POST = async (req: Request) => {
  const input = inputSchema.safeParse(await req.json());
  if (input.error !== undefined) {
    return new Response(input.error.message, { status: 400 });
  }

  try {
    const eventOutput = await runWorkflowFromTrigger(
      input.data.id,
      toWorkflowTriggerContext(input.data.id, input.data.trigger),
    );
    return Response.json({ success: true, eventId: eventOutput });
  } catch (error) {
    if (error instanceof Error && error.message === 'Workflow not found') {
      return new Response('Workflow not found', { status: 404 });
    }

    return Response.json(
      { error: `Failed to trigger workflow : ${(error as Error).message}` },
      { status: 500 },
    );
  }
};
