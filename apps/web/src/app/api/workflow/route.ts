import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flows } from '@/db/schema';
import { createCaller } from '@/server/routers';
import { triggerWorkflow } from '@/workflow/execution/client';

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
  const trpcCallerHeaders = new Headers();
  trpcCallerHeaders.set('x-workflow-id', input.data.id);
  const trpcCaller = createCaller({
    db: db,
    headers: trpcCallerHeaders,
    setHeader: async () => {},
  });
  try {
    const eventOutput = await triggerWorkflow({
      workflowId: input.data.id,
      userId: foundWorkflow[0]?.userId ?? '',
      caller: trpcCaller,
    });
    return Response.json({ success: true, eventId: eventOutput });
  } catch (error) {
    return Response.json(
      { error: `Failed to trigger workflow : ${(error as Error).message}` },
      { status: 500 },
    );
  }
};
