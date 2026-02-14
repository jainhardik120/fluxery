'use client';

import { useState } from 'react';

import { JsonSchemaBuilder } from '@workflow-editor/ui';

const Page = () => {
  const [schema, setSchema] = useState({});
  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">Workflow Editor</h1>
      <JsonSchemaBuilder value={schema} onValueChange={setSchema} />
    </div>
  );
};

export default Page;
