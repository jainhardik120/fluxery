import { ConditionalNodeSchemas, DateTimeNodeSchemas } from '@workflow-editor/nodes';
import { describe, expect, it } from 'vitest';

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
  });
});
