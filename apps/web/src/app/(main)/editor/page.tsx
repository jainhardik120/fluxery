'use client';

import { useState } from 'react';

import { jsonSchemaToTypeString } from '@workflow-editor/core/schema/json-schema-to-type-string';
import { JsonSchemaBuilder } from '@workflow-editor/ui';

const Page = () => {
  const [schema, setSchema] = useState({});
  const typeDefination = jsonSchemaToTypeString(schema);
  return (
    <div className="flex h-full w-full justify-center">
      <div className="w-2xl">
        <JsonSchemaBuilder value={schema} onValueChange={setSchema} />
      </div>
      <pre>{typeDefination}</pre>
    </div>
  );
};

export default Page;
