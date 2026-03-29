import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  blocksPlugin,
  type BlocksPlugin,
  type FluxeryBlockTemplate,
} from '@fluxery/plugins/blocks';
import { TRPCError } from '@trpc/server';

import { config } from '@/lib/aws-config';
import { env } from '@/lib/env';

import { requirePluginSession } from './auth';

const s3Client = new S3Client(config);

const getBlockS3Key = (userId: string, blockId: string) => `blocks/${userId}/${blockId}.json`;

const readObjectAsJson = async (key: string) => {
  const response = await s3Client.send(
    new GetObjectCommand({
      Bucket: env.AWS_BUCKET_NAME,
      Key: key,
    }),
  );
  const body = response.Body;
  if (body === undefined) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'Block definition not found',
    });
  }
  const content = await body.transformToString();
  return JSON.parse(content) as Record<string, unknown>;
};

export const createBlocksApiPlugin = (): BlocksPlugin =>
  blocksPlugin({
    getBlockDefinition: async ({ blockId, ctx }) => {
      const session = await requirePluginSession(ctx);
      return readObjectAsJson(
        getBlockS3Key(session.user.id, blockId),
      ) as Promise<FluxeryBlockTemplate>;
    },
    getUploadUrl: async ({ blockId, ctx }) => {
      const session = await requirePluginSession(ctx);
      const resolvedBlockId = blockId ?? crypto.randomUUID();
      const command = new PutObjectCommand({
        Bucket: env.AWS_BUCKET_NAME,
        Key: getBlockS3Key(session.user.id, resolvedBlockId),
        ContentType: 'application/json',
      });
      const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
      return {
        blockId: resolvedBlockId,
        uploadUrl,
      };
    },
    listBlocks: async ({ ctx }) => {
      const session = await requirePluginSession(ctx);
      const prefix = `blocks/${session.user.id}/`;
      const response = await s3Client.send(
        new ListObjectsV2Command({
          Bucket: env.AWS_BUCKET_NAME,
          Prefix: prefix,
        }),
      );

      const objects = response.Contents ?? [];

      const blocks = await Promise.all(
        objects
          .filter((item) => typeof item.Key === 'string' && item.Key.endsWith('.json'))
          .map(async (item) => {
            const key = item.Key as string;
            const itemBlockId = key.slice(prefix.length).replace(/\.json$/, '');
            try {
              const definition = await readObjectAsJson(key);
              return {
                blockId: itemBlockId,
                name:
                  typeof definition.name === 'string' && definition.name.length > 0
                    ? definition.name
                    : itemBlockId,
                updatedAt: item.LastModified?.toISOString() ?? null,
              };
            } catch {
              return {
                blockId: itemBlockId,
                name: itemBlockId,
                updatedAt: item.LastModified?.toISOString() ?? null,
              };
            }
          }),
      );

      return blocks.sort((a, b) => {
        if (a.updatedAt === null) {
          return 1;
        }
        if (b.updatedAt === null) {
          return -1;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    },
  });
