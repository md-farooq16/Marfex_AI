import multer from 'multer';
import { uploadFileToS3, generatePresignedUploadUrl, getS3Status } from '../services/s3.service.js';

// Configure multer with memory storage (up to 15MB file size)
const storage = multer.memoryStorage();
export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB max
});

/**
 * Direct file upload to AWS S3 (multipart/form-data)
 */
export async function uploadFileController(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { buffer, originalname, mimetype } = req.file;
    const result = await uploadFileToS3(buffer, originalname, mimetype);

    res.status(200).json({
      message: 'File uploaded successfully',
      file: result,
    });
  } catch (error) {
    console.error('Upload Error:', error);
    res.status(500).json({ error: error.message || 'File upload failed' });
  }
}

/**
 * Generate AWS S3 pre-signed upload URL for direct client-to-S3 uploads
 */
export async function getPresignedUrlController(req, res) {
  try {
    const { filename, fileType } = req.body;
    if (!filename || !fileType) {
      return res.status(400).json({ error: 'filename and fileType are required' });
    }

    const data = await generatePresignedUploadUrl(filename, fileType);
    res.status(200).json(data);
  } catch (error) {
    console.error('Presigned URL Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate presigned URL' });
  }
}

/**
 * Check AWS S3 storage service health and status
 */
export function s3StatusController(req, res) {
  const status = getS3Status();
  res.status(200).json({
    service: 'AWS S3 Storage Engine',
    status,
  });
}
