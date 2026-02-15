'use client';

import { Button } from '@hardik-jain/ui/components/button';
import { z } from 'zod';

import { CronBuilder } from '@/components/cron-builder';
import MutationModal from '@/components/mutation-modal';
import { useTRPCMutation } from '@/server/react';
import { createFlowSchema } from '@/types';

const CreateFlowDialog = () => {
  const mutation = useTRPCMutation((trpc) => trpc.flow.createFlow.mutationOptions());
  return (
    <MutationModal
      button={<Button>Create Flow</Button>}
      defaultValues={{ name: '', cronSchedule: null }}
      fields={[
        {
          name: 'name',
          label: 'Flow Name',
          type: 'input',
          placeholder: 'Enter flow name',
        },
        {
          name: 'cronSchedule',
          label: 'Cron Schedule',
          type: 'custom',
          render: ({ value, onChange }) => {
            return (
              <CronBuilder
                className="w-full max-w-[576px] 2xl:h-[438px] 2xl:w-[576px]"
                defaultValue={value ?? undefined}
                onChange={onChange}
              />
            );
          },
        },
      ]}
      modalClassName="sm:max-w-auto w-auto"
      mutation={mutation}
      schema={createFlowSchema.extend({
        cronSchedule: z.string().nullable(),
      })}
      successToast={() => 'Flow created successfully'}
      titleText="Create New Flow"
    />
  );
};

export default CreateFlowDialog;
