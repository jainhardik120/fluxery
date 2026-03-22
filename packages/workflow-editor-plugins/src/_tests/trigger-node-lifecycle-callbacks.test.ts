import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type {
  Node,
  TRPCClient,
  WorkflowData,
  WorkflowEditorPluginContext,
  WorkflowId,
} from '@fluxery/core';
import { getTRPCPluginAPIs } from '@fluxery/ui';

import { CronTriggerNodeHandler } from '../triggers/cron/cron-trigger-handler';
import { EventTriggerNodeHandler } from '../triggers/event/event-trigger-handler';

vi.mock('@fluxery/ui', () => ({
  getTRPCPluginAPIs: vi.fn(),
}));

const WORKFLOW_DATA: WorkflowData = {
  nodes: [],
  edges: [],
};

const PLUGIN_CONTEXT: WorkflowEditorPluginContext = {
  baseUrl: 'https://example.com',
  endpoint: '/api/plugins',
};

const createNode = (id: string, type: string, configuration?: Record<string, unknown>): Node => ({
  id,
  type,
  position: { x: 0, y: 0 },
  data: configuration === undefined ? {} : { configuration },
});

const createMutationHandler = <TInput>(
  mutationFn: (input: TInput) => Promise<unknown> | unknown,
) => ({
  mutationOptions: () => ({
    mutationFn,
  }),
});

const createCallbackContext = () => ({
  currentWorkflowData: WORKFLOW_DATA,
  previousWorkflowData: WORKFLOW_DATA,
  extras: {
    workflowId: 'workflow-1' as WorkflowId,
  },
  pluginContext: PLUGIN_CONTEXT,
  queryClient: new QueryClient(),
  trpc: {} as TRPCClient,
});

describe('trigger node lifecycle callbacks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('saves cron triggers when a cron expression is configured', async () => {
    const saveTrigger = vi.fn(async () => undefined);
    const deleteTrigger = vi.fn(async () => undefined);
    vi.mocked(getTRPCPluginAPIs).mockReturnValue({
      saveTrigger: createMutationHandler(saveTrigger),
      deleteTrigger: createMutationHandler(deleteTrigger),
    } as never);

    const handler = new CronTriggerNodeHandler();

    await handler.onNodeAdded({
      ...createCallbackContext(),
      node: createNode('cron-node', 'trigger-cron', {
        cronExpression: '0 * * * *',
      }),
    });

    expect(saveTrigger).toHaveBeenCalledOnce();
    expect(saveTrigger).toHaveBeenNthCalledWith(
      1,
      {
        nodeId: 'cron-node',
        cronExpression: '0 * * * *',
        extras: {
          workflowId: 'workflow-1',
        },
      },
      expect.anything(),
    );
    expect(deleteTrigger).not.toHaveBeenCalled();
  });

  it('deletes cron triggers when the cron expression is cleared', async () => {
    const saveTrigger = vi.fn(async () => undefined);
    const deleteTrigger = vi.fn(async () => undefined);
    vi.mocked(getTRPCPluginAPIs).mockReturnValue({
      saveTrigger: createMutationHandler(saveTrigger),
      deleteTrigger: createMutationHandler(deleteTrigger),
    } as never);

    const handler = new CronTriggerNodeHandler();

    await handler.onNodeUpdated({
      ...createCallbackContext(),
      node: createNode('cron-node', 'trigger-cron', {
        cronExpression: '   ',
      }),
      previousNode: createNode('cron-node', 'trigger-cron', {
        cronExpression: '0 * * * *',
      }),
    });

    expect(deleteTrigger).toHaveBeenCalledOnce();
    expect(deleteTrigger).toHaveBeenNthCalledWith(
      1,
      {
        nodeId: 'cron-node',
        extras: {
          workflowId: 'workflow-1',
        },
      },
      expect.anything(),
    );
    expect(saveTrigger).not.toHaveBeenCalled();
  });

  it('saves event triggers when the configured event changes', async () => {
    const saveTrigger = vi.fn(async () => undefined);
    const deleteTrigger = vi.fn(async () => undefined);
    vi.mocked(getTRPCPluginAPIs).mockReturnValue({
      saveTrigger: createMutationHandler(saveTrigger),
      deleteTrigger: createMutationHandler(deleteTrigger),
    } as never);

    const handler = new EventTriggerNodeHandler({
      'user.created': {
        dataSchema: z.object({ id: z.string() }),
      },
      'user.updated': {
        dataSchema: z.object({ id: z.string() }),
      },
    });

    await handler.onNodeUpdated({
      ...createCallbackContext(),
      node: createNode('event-node', 'trigger-event', {
        eventName: 'user.updated',
      }),
      previousNode: createNode('event-node', 'trigger-event', {
        eventName: 'user.created',
      }),
    });

    expect(saveTrigger).toHaveBeenCalledOnce();
    expect(saveTrigger).toHaveBeenNthCalledWith(
      1,
      {
        nodeId: 'event-node',
        eventName: 'user.updated',
        extras: {
          workflowId: 'workflow-1',
        },
      },
      expect.anything(),
    );
    expect(deleteTrigger).not.toHaveBeenCalled();
  });

  it('deletes event triggers when the node is removed', async () => {
    const saveTrigger = vi.fn(async () => undefined);
    const deleteTrigger = vi.fn(async () => undefined);
    vi.mocked(getTRPCPluginAPIs).mockReturnValue({
      saveTrigger: createMutationHandler(saveTrigger),
      deleteTrigger: createMutationHandler(deleteTrigger),
    } as never);

    const handler = new EventTriggerNodeHandler({
      'user.created': {
        dataSchema: z.object({ id: z.string() }),
      },
    });

    await handler.onNodeRemoved({
      ...createCallbackContext(),
      node: createNode('event-node', 'trigger-event', {
        eventName: 'user.created',
      }),
    });

    expect(deleteTrigger).toHaveBeenCalledOnce();
    expect(deleteTrigger).toHaveBeenNthCalledWith(
      1,
      {
        nodeId: 'event-node',
        extras: {
          workflowId: 'workflow-1',
        },
      },
      expect.anything(),
    );
    expect(saveTrigger).not.toHaveBeenCalled();
  });
});
