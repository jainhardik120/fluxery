'use client';

import { WorkflowImportViewer } from '@hardik-jain/workflow-editor-plugins/ui';

const Page = () => {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <WorkflowImportViewer />
    </div>
  );
};

export default Page;
