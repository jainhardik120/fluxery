'use client';

import MutationModal from '@/components/mutation-modal';
import { Button } from '@/components/ui/button';
import { useTRPCMutation } from '@/server/react';
import { createFlowSchema } from '@/types';

const CreateFlowDialog = () => {
  const mutation = useTRPCMutation((trpc) => trpc.flow.createFlow.mutationOptions());
  return (
    <MutationModal
      button={<Button>Create Flow</Button>}
      defaultValues={{ name: '' }}
      fields={[
        {
          name: 'name',
          label: 'Flow Name',
          type: 'input',
          placeholder: 'Enter flow name',
        },
      ]}
      mutation={mutation}
      schema={createFlowSchema}
      successToast={() => 'Flow created successfully'}
    />
  );
};

export default CreateFlowDialog;
