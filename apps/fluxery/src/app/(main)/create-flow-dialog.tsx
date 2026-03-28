'use client';

import { Button } from '@fluxery/design-system/components/button';

import MutationModal from '@/components/mutation-modal';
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
      modalClassName="sm:max-w-auto w-auto"
      mutation={mutation}
      schema={createFlowSchema}
      successToast={() => 'Flow created successfully'}
      titleText="Create New Flow"
    />
  );
};

export default CreateFlowDialog;
