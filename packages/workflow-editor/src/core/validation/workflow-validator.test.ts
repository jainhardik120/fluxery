import {
  ConditionalNodeSchemas,
  DateTimeNodeSchemas,
  HttpNodeSchemas,
} from '@workflow-editor/nodes';
import { describe, expect, it } from 'vitest';

import httpTestWorkflow from './http-test-workflow.json';
import testWorkflow from './test-workflow.json';
import { validateWorkflow } from './workflow-validator';

describe('workflow-validator', () => {
  const nodeSchemas = {
    ...DateTimeNodeSchemas,
    ...ConditionalNodeSchemas,
  };
  describe('validateWorkflow', () => {
    it('should validate a workflow with valid nodes', () => {
      const result = validateWorkflow(testWorkflow.nodes, testWorkflow.edges, nodeSchemas);
      if (result.valid) {
        console.log(JSON.stringify(result.dependencyMap, null, 2));
      }
      expect(result.valid).toBe(true);
    });

    it('should validate a workflow with HTTP request nodes', () => {
      const httpSchemas = {
        ...HttpNodeSchemas,
      };
      const result = validateWorkflow(httpTestWorkflow.nodes, httpTestWorkflow.edges, httpSchemas);
      if (!result.valid) {
        console.log('Errors:', result.errors);
      }
      expect(result.valid).toBe(true);
    });
  });
});
