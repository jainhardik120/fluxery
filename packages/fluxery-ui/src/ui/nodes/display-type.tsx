import { useMemo } from 'react';

import { jsonSchemaToTypeString } from '@fluxery/core';
import { type z } from 'zod';

type JSONSchema = z.core.JSONSchema.JSONSchema;

const DisplayType = ({ schema }: { schema: JSONSchema }) => {
  const typeStr = useMemo(() => jsonSchemaToTypeString(schema), [schema]);
  if (typeStr.split('\n').length > 1) {
    return (
      <div>
        <strong>Type:</strong>
        <pre className="text-xs">
          <code>{typeStr}</code>
        </pre>
      </div>
    );
  }
  return (
    <p>
      <strong>Type:</strong> {typeStr}
    </p>
  );
};

export const getInputTooltipContent = (
  propSchema: JSONSchema | undefined,
  configuredValue: unknown,
  isConfigured: boolean,
): React.ReactElement => {
  if (isConfigured && configuredValue !== undefined) {
    return (
      <div className="space-y-1">
        <DisplayType schema={propSchema ?? {}} />
        <p>
          <strong>Value:</strong> {JSON.stringify(configuredValue)}
        </p>
      </div>
    );
  }

  return (
    <div>
      <DisplayType schema={propSchema ?? {}} />
    </div>
  );
};

export const getOutputTooltipContent = (propSchema: JSONSchema | undefined): React.ReactElement => {
  return (
    <div>
      <DisplayType schema={propSchema ?? {}} />
    </div>
  );
};

export const getExecutionSuccessTooltipContent = (): React.ReactElement => {
  return (
    <div className="space-y-1">
      <DisplayType schema={{ type: 'boolean' }} />
      <p>True when the node succeeds. False when it fails.</p>
    </div>
  );
};
