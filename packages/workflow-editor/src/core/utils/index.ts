import capitalize from 'lodash/capitalize';
import startCase from 'lodash/startCase';
import words from 'lodash/words';

import type { DependencyInfo, Node, ExecutionResult } from '@workflow-editor/types';

export const buildNodeEventId = (nodeId: string, eventName: string) => {
  return `${nodeId}###${eventName}`;
};
export const buildNodeInput = (
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, ExecutionResult>,
): Record<string, unknown> => {
  const input: Record<string, unknown> = { ...(node.data.configuration ?? {}) };

  for (const dep of dependencies) {
    if (dep.targetHandle === 'trigger') {
      continue;
    }
    let resultId = dep.sourceNodeId;
    let sourceKey = dep.sourceHandle;
    const isEvent = isEventHandle(dep.sourceHandle);
    if (isEvent.isEvent) {
      resultId = buildNodeEventId(dep.sourceNodeId, isEvent.eventName);
      sourceKey = isEvent.eventHandle;
    }
    const sourceResult = resultMap.get(resultId);
    if (sourceResult?.success === true) {
      const sourceData = sourceResult.data as Record<string, unknown>;
      if (sourceKey in sourceData) {
        input[dep.targetHandle] = sourceData[sourceKey];
      }
    }
  }

  return input;
};

export const humanizeCamelCase = (input: string) => {
  if (input.length === 0) {
    return '';
  }
  const wordsArray = words(startCase(input));
  const knownAcronyms = new Set(['ID', 'URL', 'API', 'UUID', 'DB', 'IP', 'UI', 'OS', 'ID']);
  return wordsArray
    .map((word) => {
      const upper = word.toUpperCase();
      if (knownAcronyms.has(upper)) {
        return upper;
      }
      return capitalize(word.toLowerCase());
    })
    .join(' ');
};

const ACRONYMS = new Set(['ai', 'aic', 'id', 'ip', 'url', 'api', 'tcp', 'udp']);

export const createDisplayName = (type: string): string => {
  return type
    .split('-')
    .map((w) => {
      if (w.length === 0) {
        return '';
      }
      const lower = w.toLowerCase();
      if (ACRONYMS.has(lower)) {
        return lower.toUpperCase();
      }
      if (lower.length <= 2) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ')
    .trim();
};

export const isEventHandle = (
  handleId: string | undefined,
):
  | {
      isEvent: false;
    }
  | {
      isEvent: true;
      eventName: string;
      eventHandle: string;
    } => {
  const isEvent = handleId?.indexOf('###') !== -1;
  if (!isEvent) {
    return {
      isEvent: false,
    };
  }
  const eventName = handleId?.split('###')[0];
  const eventHandle = handleId?.split('###')[1];
  if (
    eventName === undefined ||
    eventName === '' ||
    eventHandle === undefined ||
    eventHandle === ''
  ) {
    return {
      isEvent: false,
    };
  }
  return {
    isEvent: true,
    eventHandle,
    eventName,
  };
};
