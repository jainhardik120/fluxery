import { sendEvent } from '@workflow-editor';

import { inngest } from '@/workflow/execution/client';
import type { nodeSchemas } from '@/workflow/nodes/node-schemas';
import type { NodeType } from '@/workflow/nodes/node-types';

export const sendTicketUpdateEvent = async (eventId: string) =>
  sendEvent<typeof nodeSchemas, NodeType.GenerateTicket, 'ticketStatusUpdated'>(inngest, eventId, {
    newStatus: 'resolved',
  });
