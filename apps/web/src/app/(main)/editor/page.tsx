'use client';
import { useState } from 'react';

import { WorkflowCodeEditor } from '@workflow-editor/ui/workflow-code-editor';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { toast } from 'sonner';
import { z } from 'zod';

import { useThemeFromCookie } from '@/components/theme-setter';
import { useTRPCMutation } from '@/server/react';

const inputSchema = z.object({ value: z.number(), label: z.string() });
const outputSchema = z.object({ result: z.array(z.number()) });

const Page = () => {
  const theme = useThemeFromCookie();
  const [code, setCode] = useState('return { result: input.value };');
  const completeCode = `(input) => {\n  ${code.split('\n').join('\n  ')}\n}`;
  const executeMutation = useTRPCMutation((trpc) => trpc.flow.executeCode.mutationOptions());
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-4 p-8">
      <h2 className="text-lg font-semibold">Workflow Code Editor</h2>
      <Input
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
        }}
      />
      <WorkflowCodeEditor
        inputSchema={z.toJSONSchema(inputSchema)}
        outputSchema={z.toJSONSchema(outputSchema)}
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
              inputSchema: z.toJSONSchema(inputSchema),
              outputSchema: z.toJSONSchema(outputSchema),
              value: { value: 2, label: 'Hello World' },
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
