'use client';
import { useState } from 'react';

import { Button } from '@workspace/ui/components/button';
import { WorkflowCodeEditor } from '@workspace/ui/components/workflow-code-editor';
import { toast } from 'sonner';

import { useThemeFromCookie } from '@/components/theme-setter';
import { useTRPCMutation } from '@/server/react';

const Page = () => {
  const theme = useThemeFromCookie();
  const [code, setCode] = useState('return input.value * 2;');
  const completeCode = `(input) => {\n  ${code.split('\n').join('\n  ')}\n}`;
  const executeMutation = useTRPCMutation((trpc) => trpc.flow.executeCode.mutationOptions());
  const inputSchema = { value: 'number', label: 'string' };
  const outputSchema = { result: 'number' };
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 p-8">
      <h2 className="text-lg font-semibold">Workflow Code Editor</h2>
      <WorkflowCodeEditor
        inputSchema={inputSchema}
        outputSchema={outputSchema}
        theme={theme === 'dark' ? 'vs-dark' : 'light'}
        value={code}
        onChange={setCode}
      />
      <div className="w-[700px] rounded-md border p-4">
        <p className="text-muted-foreground text-sm font-medium">Generated function code:</p>
        <pre className="text-foreground mt-2 text-sm">{completeCode}</pre>
        <Button
          onClick={async () => {
            const result = await executeMutation.mutateAsync({
              code: completeCode,
              inputSchema: {
                $schema: 'https://json-schema.org/draft/2020-12/schema',
                type: 'object',
                properties: {
                  value: {
                    type: 'number',
                  },
                  label: {
                    type: 'string',
                  },
                },
                required: ['value', 'label'],
                additionalProperties: false,
              },
              outputSchema: {
                $schema: 'https://json-schema.org/draft/2020-12/schema',
                type: 'object',
                properties: {
                  result: {
                    type: 'number',
                  },
                },
                required: ['result'],
                additionalProperties: false,
              },
            });
            toast.success(`Execution result: ${JSON.stringify(result, null, 2)}`);
          }}
        >
          Execute
        </Button>
      </div>
    </div>
  );
};

export default Page;
