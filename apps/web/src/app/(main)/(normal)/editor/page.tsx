'use client';

import { useState } from 'react';

import { jsonSchemaToTypeString } from '@workflow-editor/core/schema/json-schema-to-type-string';
import { JsonSchemaBuilder, WorkflowImportViewer } from '@workflow-editor/ui';

const Page = () => {
  const [schema, setSchema] = useState({});
  const typeDefination = jsonSchemaToTypeString(schema);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <div className="w-2xl">
        <JsonSchemaBuilder value={schema} onValueChange={setSchema} />
      </div>
      <pre>{typeDefination}</pre>
      <WorkflowImportViewer />
    </div>
  );
};

export default Page;
