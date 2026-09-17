import { Router } from 'express';
import {
  uploadMiddleware,
  uploadFileController,
  getPresignedUrlController,
  s3StatusController,
} from '../controllers/upload.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const uploadRouter = Router();

// Upload file directly (multipart/form-data)
uploadRouter.post('/', authMiddleware, uploadMiddleware.single('file'), uploadFileController);

// Generate presigned AWS S3 PUT URL for direct client upload
uploadRouter.post('/presigned', authMiddleware, getPresignedUrlController);

// Check AWS S3 status
uploadRouter.get('/status', s3StatusController);

export default uploadRouter;
