import { describe, expect, it } from 'vitest';

import type { WorkflowId } from '@hardik-jain/workflow-editor-core';

import { HttpNodeFunctions } from '../nodes/http';

const TEST_URL = 'https://jsonplaceholder.typicode.com/posts/1';
const HTTP_OK = 200;
const HTTP_CREATED = 201;

const mockContext = {
  workflowId: 'test-workflow' as WorkflowId,
  runId: 'test-run',
  eventId: 'test-event',
  invokeTimestamp: new Date(),
};

const mockEvents = {};

const mockLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {},
};

describe('HttpNodeFunctions', () => {
  describe('httpRequest', () => {
    it('should make a successful GET request', async () => {
      const result = await HttpNodeFunctions.httpRequest(
        {
          url: TEST_URL,
          method: 'GET',
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(result.status).toBe(HTTP_OK);
      expect(result.statusText).toBe('OK');
      expect(result.data).toHaveProperty('id');
      expect(result.data).toHaveProperty('title');
    });

    it('should make a successful POST request', async () => {
      const result = await HttpNodeFunctions.httpRequest(
        {
          url: 'https://jsonplaceholder.typicode.com/posts',
          method: 'POST',
          body: {
            title: 'Test Post',
            body: 'This is a test',
            userId: 1,
          },
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(result.status).toBe(HTTP_CREATED);
      expect(result.data).toHaveProperty('id');
    });

    it('should handle query parameters', async () => {
      const result = await HttpNodeFunctions.httpRequest(
        {
          url: 'https://jsonplaceholder.typicode.com/posts',
          method: 'GET',
          queryParams: {
            userId: '1',
          },
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(result.status).toBe(HTTP_OK);
      expect(Array.isArray(result.data)).toBe(true);
    });

    it('should handle custom headers', async () => {
      const result = await HttpNodeFunctions.httpRequest(
        {
          url: TEST_URL,
          method: 'GET',
          headers: {
            'X-Custom-Header': 'test-value',
          },
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(result.status).toBe(HTTP_OK);
      expect(result.headers).toHaveProperty('content-type');
    });

    it('should handle different HTTP methods', async () => {
      const putResult = await HttpNodeFunctions.httpRequest(
        {
          url: TEST_URL,
          method: 'PUT',
          body: {
            id: 1,
            title: 'Updated Title',
            body: 'Updated body',
            userId: 1,
          },
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(putResult.status).toBe(HTTP_OK);
      expect(putResult.data).toHaveProperty('id');
    });

    it('should handle PATCH requests', async () => {
      const result = await HttpNodeFunctions.httpRequest(
        {
          url: TEST_URL,
          method: 'PATCH',
          body: {
            title: 'Patched Title',
          },
        },
        mockContext,
        mockEvents,
        mockLogger,
      );

      expect(result.status).toBe(HTTP_OK);
    });
  });
});
