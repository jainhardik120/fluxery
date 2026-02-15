import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { eq, and } from 'drizzle-orm';

import type { Database } from '@/db';
import { flows } from '@/db/schema';
import { config } from '@/lib/aws-config';
import { env } from '@/lib/env';

import type { WorkflowData } from '@hardik-jain/workflow-editor';

const WORKFLOW_NOT_FOUND = 'Workflow not found';

const s3Client = new S3Client(config);

const downloadFromS3 = async (key: string): Promise<string | null> => {
  try {
    const command = new GetObjectCommand({
      Bucket: env.AWS_BUCKET_NAME,
      Key: key,
    });
    const response = await s3Client.send(command);
    if (response.Body === undefined) {
      return null;
    }
    return await response.Body.transformToString();
  } catch (error: unknown) {
    if (error instanceof Error) {
      const HTTP_NOT_FOUND = 404;
      const err = error as Error & Partial<{ $metadata?: { httpStatusCode?: number } }>;
      if (error.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === HTTP_NOT_FOUND) {
        return null;
      }
      throw error;
    } else {
      throw new Error(`Unknown error: ${String(error)}`, { cause: error });
    }
  }
};

export const getWorkflowData = async (workflowId: string, db: Database) => {
  const existingWorkflows = await db
    .select()
    .from(flows)
    .where(and(eq(flows.id, workflowId)));
  if (existingWorkflows.length === 0) {
    throw new Error(WORKFLOW_NOT_FOUND);
  }
  const existingWorkflow = existingWorkflows[0];
  if (existingWorkflow === undefined) {
    throw new Error(WORKFLOW_NOT_FOUND);
  }
  try {
    const data = await downloadFromS3(`workflows/${existingWorkflow.userId}/${workflowId}.json`);
    if (data === null) {
      return { workflowChart: null, existingWorkflow };
    }
    return { workflowChart: JSON.parse(data) as WorkflowData, existingWorkflow };
  } catch {
    throw new Error(WORKFLOW_NOT_FOUND);
  }
};
