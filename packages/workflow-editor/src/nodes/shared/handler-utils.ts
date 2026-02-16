/* eslint-disable sonarjs/function-return-type */

import type { NodeSchemaResolutionContext } from '../../core/node-runtime';
import type { Edge, Node } from '../../types';
import type { z } from 'zod';

import { isEventHandle } from '../../core/utils';

export const hasObjectConfiguration = (value: unknown): value is Record<string, unknown> => {
  return value !== null && value !== undefined && typeof value === 'object';
};

export const getNodeConfiguration = (node: Node): Record<string, unknown> => {
  return hasObjectConfiguration(node.data.configuration) ? node.data.configuration : {};
};

export const getSchemaFromConfiguration = (
  node: Node,
  key: string,
): z.core.JSONSchema._JSONSchema | undefined => {
  const configuration = getNodeConfiguration(node);
  const value = configuration[key];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'object') {
    return value as z.core.JSONSchema._JSONSchema;
  }
  return undefined;
};

export const getSourcePropertySchema = (
  edge: Edge,
  context: NodeSchemaResolutionContext,
): z.core.JSONSchema._JSONSchema | undefined => {
  const sourceSchema = context.resolveNodeSchema(edge.source);
  if (sourceSchema === undefined) {
    return undefined;
  }
  const { sourceHandle } = edge;
  if (sourceHandle === undefined || sourceHandle === null || sourceHandle === '') {
    return undefined;
  }
  const event = isEventHandle(sourceHandle);
  if (event.isEvent) {
    return sourceSchema.events?.[event.eventName]?.data.properties[event.eventHandle];
  }
  return sourceSchema.output.properties[sourceHandle];
};
