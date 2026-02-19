export interface WorkflowTriggerSyncCallbacks<TriggerInsert extends { id: string }> {
  clearWorkflowTriggers: (workflowId: string) => Promise<void>;
  deleteWorkflowTriggersNotIn: (workflowId: string, triggerIds: string[]) => Promise<void>;
  upsertWorkflowTrigger: (trigger: TriggerInsert) => Promise<void>;
}

export const syncWorkflowTriggersWithCallbacks = async <TriggerInsert extends { id: string }>(
  flowId: string,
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
