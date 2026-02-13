import {
  ConditionalNodeSchemas,
  DateTimeNodeSchemas,
  HttpNodeSchemas,
} from '@workflow-editor/nodes';
import { describe, expect, it } from 'vitest';

import httpTestWorkflow from './test-workflows/http-test-workflow.json';
import testWorkflow from './test-workflows/test-workflow.json';
import { validateWorkflow } from './workflow-validator';

describe('workflow-validator', () => {
  const nodeSchemas = {
    ...DateTimeNodeSchemas,
    ...ConditionalNodeSchemas,
    ...HttpNodeSchemas,
  };
  const tests = [
    {
      name: 'validates a workflow with valid nodes',
      nodes: testWorkflow.nodes,
      edges: testWorkflow.edges,
      schemas: nodeSchemas,
      expectedValid: true,
    },
    {
      name: 'validates a workflow with HTTP request nodes',
      nodes: httpTestWorkflow.nodes,
      edges: httpTestWorkflow.edges,
      schemas: nodeSchemas,
      expectedValid: true,
    },
  ];
  describe('validateWorkflow', () => {
    it.each(tests)('$name', ({ nodes, edges, schemas, expectedValid }) => {
      const result = validateWorkflow(nodes, edges, schemas);
      if (!result.valid) {
        console.log('Validation errors:', result.errors);
      }
      expect(result.valid).toBe(expectedValid);
    });
  });
});
