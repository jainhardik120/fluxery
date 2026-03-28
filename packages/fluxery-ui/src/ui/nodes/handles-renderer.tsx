import { getInputTooltipContent, getOutputTooltipContent } from './display-type';
import { InputOutputHandle } from './input-output-handle';

import type { InputEntry } from '../sidebar/use-node-schema';
import type { z } from 'zod';

type JSONSchema = z.core.JSONSchema.JSONSchema;

export const InputHandlesRenderer = ({
  allInputs,
  inputJson,
  config,
  inputsViaConfiguration,
  tooltipEnabled,
}: {
  allInputs: InputEntry[];
  inputJson: JSONSchema;
  config: Record<string, unknown>;
  inputsViaConfiguration: InputEntry[];
  tooltipEnabled: boolean;
}) => {
  return (
    <div className="flex flex-col items-start justify-center gap-4">
      {allInputs.map(([propName]) => {
        const propSchema = inputJson.properties?.[propName] as JSONSchema | undefined;
        const configuredEntry = inputsViaConfiguration.find(
          ([configName]) => configName === propName,
        );
        const isConfigured = configuredEntry !== undefined;
        const configuredValue = config[propName];

        return (
          <InputOutputHandle
            key={propName}
            connectable={!isConfigured}
            propName={propName}
            tooltipContent={getInputTooltipContent(propSchema, configuredValue, isConfigured)}
            tooltipEnabled={tooltipEnabled}
            type="input"
          />
        );
      })}
    </div>
  );
};

export const OutputHandlesRenderer = ({
  outputJson,
  tooltipEnabled,
}: {
  outputJson: JSONSchema;
  tooltipEnabled: boolean;
}) => {
  return (
    <div className="flex flex-col items-end justify-center gap-4">
      {Object.entries(outputJson.properties ?? {}).map(([propName]) => {
        const propSchema = outputJson.properties?.[propName] as JSONSchema | undefined;

        return (
          <InputOutputHandle
            key={propName}
            propName={propName}
            tooltipContent={getOutputTooltipContent(propSchema)}
            tooltipEnabled={tooltipEnabled}
            type="output"
          />
        );
      })}
    </div>
  );
};
