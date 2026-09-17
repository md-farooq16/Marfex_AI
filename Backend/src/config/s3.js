import { S3Client } from '@aws-sdk/client-s3';
import 'dotenv/config';

const region = process.env.AWS_REGION || 'us-east-1';
const bucket = process.env.AWS_S3_BUCKET || 'marfex-ai-storage';
const endpoint = process.env.AWS_ENDPOINT || null;

export const isS3Configured = () => {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    (process.env.AWS_S3_BUCKET || process.env.AWS_ENDPOINT)
  );
};

let s3ClientInstance = null;

export const getS3Client = () => {
  if (!s3ClientInstance) {
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

    s3ClientInstance = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey
        ? {
            credentials: {
              accessKeyId,
              secretAccessKey,
            },
          }
        : {}),
    });
  }
  return s3ClientInstance;
};

export const S3_BUCKET = bucket;
export const S3_REGION = region;
export const S3_ENDPOINT = endpoint;
