import fs from 'fs';
import path from 'path';
import { Request, Response, Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { UPLOAD_ROOT } from '../../middleware/upload.middleware';
import { AppError } from '../../utils/AppError';

const router = Router();
router.use(authenticate);

// Authenticated tenant-isolated file serving (prevents cross-tenant file access)
router.get('/:gymId/:filename', (req: Request, res: Response) => {
  if (req.params.gymId !== req.auth!.gymId) {
    throw new AppError('Cross-tenant file access is forbidden', 403, 'FORBIDDEN');
  }

  const safeFilename = path.basename(String(req.params.filename));
  const fullPath = path.join(UPLOAD_ROOT, req.auth!.gymId, safeFilename);
  if (!fs.existsSync(fullPath)) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }

  return res.sendFile(fullPath);
});

export default router;
