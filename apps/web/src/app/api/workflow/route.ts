import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flows } from '@/db/schema';
import { env } from '@/lib/env';
import { inngest } from '@/workflow/execution/client';
import type { nodeFns } from '@/workflow/nodes/node-functions';
import type { nodeSchemas } from '@/workflow/nodes/node-schemas';

import type { InferContext } from '@workflow-editor';

const inputSchema = z.object({
  id: z.uuid(),
});

export const POST = async (req: Request) => {
  const input = inputSchema.safeParse(await req.json());
  if (input.error !== undefined) {
    return new Response(input.error.message, { status: 400 });
  }
  const foundWorkflow = await db.select().from(flows).where(eq(flows.id, input.data.id));
  if (foundWorkflow.length === 0) {
    return new Response('Workflow not found', { status: 404 });
  }
  try {
    await inngest.send({
      name: `workflow-automation${env.NODE_ENV === 'development' ? '-dev' : ''}`,
      data: {
        workflowId: input.data.id,
        userId: foundWorkflow[0]?.userId ?? '',
      } satisfies InferContext<typeof nodeFns, typeof nodeSchemas>,
    });
  } catch (error) {
    return Response.json(
      { error: `Failed to trigger workflow : ${(error as Error).message}` },
      { status: 500 },
    );
  }
  return Response.json({ success: true });
};
