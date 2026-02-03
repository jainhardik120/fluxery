import _ from 'lodash';

import type { NodeType, NodeCategory } from '@/workflow/nodes/node-types';
import type { DependencyInfo, Node, NodeExecutionResult } from '@/workflow/types';

export const buildNodeInput = (
  node: Node,
  dependencies: DependencyInfo[],
  resultMap: Map<string, NodeExecutionResult>,
): Record<string, unknown> => {
  const input: Record<string, unknown> = { ...(node.data.configuration ?? {}) };

  for (const dep of dependencies) {
    if (dep.targetHandle === 'trigger') {
      continue;
    }
    const sourceResult = resultMap.get(dep.sourceNodeId);
    if (sourceResult?.success === true) {
      const sourceData = sourceResult.data as Record<string, unknown>;
      if (dep.sourceHandle in sourceData) {
        input[dep.targetHandle] = sourceData[dep.sourceHandle];
      }
    }
  }

  return input;
};

export const humanizeCamelCase = (input: string) => {
  if (input.length === 0) {
    return '';
  }
  const words = _.words(_.startCase(input));
  const knownAcronyms = new Set(['ID', 'URL', 'API', 'UUID', 'DB', 'IP', 'UI', 'OS', 'ID']);
  return words
    .map((word) => {
      const upper = word.toUpperCase();
      if (knownAcronyms.has(upper)) {
        return upper;
      }
      return _.capitalize(word.toLowerCase());
    })
    .join(' ');
};

const ACRONYMS = new Set(['ai', 'aic', 'id', 'ip', 'url', 'api', 'tcp', 'udp']);

export const createDisplayName = (type: NodeType | NodeCategory | string): string => {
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
