export type FlowTriggerType = 'cron' | 'manual' | 'http' | 'event';

export interface CronFlowTrigger {
  cronExpression: string;
  flowId: string;
  id: string;
  name: string;
  payload: Record<string, unknown> | null;
}

export interface FlowTriggerNotification {
  cronExpression?: string | null;
  enabled?: boolean;
  flowId?: string;
  id: string;
  name?: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  payload?: Record<string, unknown> | null;
  type?: FlowTriggerType;
}

export interface FlowJobData {
  flowId: string;
  triggerData: Record<string, unknown> | null;
  triggerId: string;
  triggerName: string;
  triggerType: 'cron';
}
