export const MERGE_NODE_TYPE = 'merge-any';

export const MERGE_INPUTS_KEY = 'mergeInputs';
export const MERGE_OUTPUT_SCHEMA_KEY = 'mergeOutputSchema';
export const MERGE_HANDLE_SEPARATOR = '__';

export type MergeInputDefinition = {
  id: string;
  label?: string;
};

const isMergeInputDefinition = (value: unknown): value is MergeInputDefinition => {
  if (value === null || value === undefined || typeof value !== 'object') {
    return false;
  }
  const entry = value as Record<string, unknown>;
  if (typeof entry.id !== 'string' || entry.id.length === 0) {
    return false;
  }
  if (entry.label !== undefined && typeof entry.label !== 'string') {
    return false;
  }
  return true;
};

export const getMergeInputsFromConfig = (
  configuration: Record<string, unknown> | null | undefined,
): MergeInputDefinition[] => {
  if (configuration === null || configuration === undefined) {
    return [];
  }
  const value = configuration[MERGE_INPUTS_KEY];
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(isMergeInputDefinition);
};

export const buildMergeHandleId = (inputId: string, field: string): string => {
  return `${inputId}${MERGE_HANDLE_SEPARATOR}${field}`;
};

export const parseMergeHandleId = (handleId: string): { inputId: string; field: string } | null => {
  const parts = handleId.split(MERGE_HANDLE_SEPARATOR);
  if (parts.length < 2) {
    return null;
  }
  const inputId = parts[0] ?? '';
  const field = parts.slice(1).join(MERGE_HANDLE_SEPARATOR);
  if (inputId === '' || field === '') {
    return null;
  }
  return { inputId, field };
};
