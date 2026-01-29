'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import dynamic from 'next/dynamic';

import { useDebouncedCallback } from 'use-debounce';

import { useHeaderTextStore, type HeaderState } from '@/hooks/use-header-store';
import { useTRPCMutation } from '@/server/react';
import type { RouterOutput } from '@/server/routers';
import { validateWorkflow } from '@/workflow/core/validation/workflow-validator';
import type { WorkflowData } from '@/workflow/types';

const FlowEditor = dynamic(() => import('@/workflow/editor/flow-editor'), { ssr: false });
type SaveStatus = 'Saved' | 'Unsaved' | 'Saving' | { error: string };

const WorkflowClientComponent = ({
  workflowId,
  flowData,
}: {
  workflowId: string;
  flowData: RouterOutput['flow']['getFlowData'];
}) => {
  const getUploadUrlMutation = useTRPCMutation((api) => api.flow.getUploadUrl.mutationOptions());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('Saved');

  const saveToS3 = useCallback(
    async (data: WorkflowData) => {
      setSaveStatus('Saving');
      try {
        const validationResult = validateWorkflow(data.nodes, data.edges);
        if (!validationResult.valid) {
          throw new Error(`Invalid workflow: ${validationResult.errors.join(', ')}`);
        }
        const { uploadUrl } = await getUploadUrlMutation.mutateAsync({ workflowId });
        const response = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          throw new Error('Failed to upload workflow data');
        }
        setSaveStatus('Saved');
      } catch (error) {
        setSaveStatus({ error: (error as Error).message });
      }
    },
    [workflowId, getUploadUrlMutation],
  );

  const debouncedSave = useDebouncedCallback((data: WorkflowData) => {
    void saveToS3(data);
  }, 2000);

  const onDataChange = useCallback(
    (data: WorkflowData) => {
      setSaveStatus('Unsaved');
      debouncedSave(data);
    },
    [debouncedSave],
  );
  const { setText, ...headerState } = useHeaderTextStore();

  const setHeaderState = useEffectEvent((val: Partial<HeaderState>) => {
    setText({ ...headerState, ...val });
  });

  useEffect(() => {
    setHeaderState({
      secondaryText: typeof saveStatus === 'string' ? saveStatus : `Error: ${saveStatus.error}`,
    });
  }, [saveStatus]);

  useEffect(() => {
    setHeaderState({
      primaryText: flowData.existingWorkflow.title,
    });
  }, [flowData.existingWorkflow.title]);

  return (
    <FlowEditor
      initialData={flowData.workflowChart ?? { nodes: [], edges: [] }}
      workflowId={workflowId}
      onDataChange={onDataChange}
    />
  );
};

export default WorkflowClientComponent;
