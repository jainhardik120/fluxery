import type { TriggerId, WorkflowId } from '@hardik-jain/workflow-editor-core';

export interface WorkflowTriggerSyncCallbacks<TriggerInsert extends { id: TriggerId }> {
  clearWorkflowTriggers: (workflowId: WorkflowId) => Promise<void>;
  deleteWorkflowTriggersNotIn: (workflowId: WorkflowId, triggerIds: TriggerId[]) => Promise<void>;
  upsertWorkflowTrigger: (trigger: TriggerInsert) => Promise<void>;
}

export const syncWorkflowTriggersWithCallbacks = async <TriggerInsert extends { id: TriggerId }>(
  flowId: WorkflowId,
  triggers: TriggerInsert[],
  callbacks: WorkflowTriggerSyncCallbacks<TriggerInsert>,
): Promise<void> => {
  const triggerIds = triggers.map((trigger) => trigger.id);

  if (triggerIds.length === 0) {
    await callbacks.clearWorkflowTriggers(flowId);
  } else {
    await callbacks.deleteWorkflowTriggersNotIn(flowId, triggerIds);
  }

  for (const trigger of triggers) {
    await callbacks.upsertWorkflowTrigger(trigger);
  }
};
