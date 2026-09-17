import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import path from 'path';
import { getS3Client, S3_BUCKET, S3_REGION, isS3Configured } from '../config/s3.js';

/**
 * Sanitizes and generates a unique, collision-resistant key for AWS S3.
 */
function generateUniqueS3Key(originalName = 'file') {
  const timestamp = Date.now();
  const randomHex = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalName) || '';
  const baseName = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
  return `uploads/${timestamp}-${randomHex}-${baseName}${ext}`;
}

/**
 * Uploads a file buffer directly to AWS S3.
 * Seamlessly falls back to local data URL if AWS credentials are not set.
 */
export async function uploadFileToS3(buffer, originalName, mimeType) {
  const s3Key = generateUniqueS3Key(originalName);
  const size = buffer.length;

  if (isS3Configured()) {
    try {
      const client = getS3Client();
      const command = new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: s3Key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: 'max-age=31536000',
      });

      await client.send(command);

      const url = `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/${s3Key}`;

      return {
        url,
        s3Key,
        name: originalName,
        size,
        fileType: mimeType,
        provider: 'AWS S3',
      };
    } catch (err) {
      console.warn('[AWS S3] Upload failed, activating resilient local fallback:', err.message);
    }
  }

  // Graceful local disk fallback (100% free, persistent)
  try {
    const fs = await import('fs');
    const uploadsDir = path.resolve('uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const cleanFileName = path.basename(s3Key);
    const localFilePath = path.join(uploadsDir, cleanFileName);
    fs.writeFileSync(localFilePath, buffer);

    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000';
    const localUrl = `${backendUrl}/uploads/${cleanFileName}`;

    return {
      url: localUrl,
      s3Key,
      name: originalName,
      size,
      fileType: mimeType,
      provider: 'Local Storage Engine (Free)',
    };
  } catch (fsErr) {
    // In-memory base64 fallback
    const base64 = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64}`;

    return {
      url: dataUrl,
      s3Key,
      name: originalName,
      size,
      fileType: mimeType,
      provider: 'Local Storage Mock',
    };
  }
}

/**
 * Generates an AWS S3 pre-signed upload URL for direct client-side S3 uploads.
 */
export async function generatePresignedUploadUrl(originalName, mimeType, expiresIn = 900) {
  const s3Key = generateUniqueS3Key(originalName);

  if (!isS3Configured()) {
    return {
      uploadUrl: `/api/upload/mock-presigned`,
      s3Key,
      fileUrl: `data:${mimeType};mock-file`,
      expiresIn,
      provider: 'Local Storage Mock',
    };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: s3Key,
    ContentType: mimeType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  const fileUrl = `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/${s3Key}`;

  return {
    uploadUrl,
    s3Key,
    fileUrl,
    expiresIn,
    provider: 'AWS S3',
  };
}

/**
 * Returns active AWS S3 configuration health status.
 */
export function getS3Status() {
  return {
    configured: isS3Configured(),
    bucket: S3_BUCKET,
    region: S3_REGION,
  };
}
