import { Router } from 'express';
import multer from 'multer';
import { requireMaintainer } from '../lib/auth.js';
import { createRateLimit } from '../lib/rateLimit.js';
import { collectNotes } from '../lib/zipNotes.js';
import { processVaultFiles } from '../lib/vaultImport.js';

const router = Router();

const MAX_ARCHIVE_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 100;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ARCHIVE_BYTES, files: MAX_FILES },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    const allowed =
      name.endsWith('.zip') ||
      name.endsWith('.md') ||
      file.mimetype === 'application/zip' ||
      file.mimetype === 'text/markdown' ||
      file.mimetype === 'text/plain';
    if (allowed) {
      cb(null, true);
      return;
    }
    cb(new Error('Upload a .zip archive or .md markdown files'));
  },
});

const uploadFields = upload.fields([
  { name: 'archive', maxCount: 1 },
  { name: 'files', maxCount: MAX_FILES },
]);

const importLimiter = createRateLimit({
  limit: 10,
  windowMs: 60 * 60 * 1000,
  message: 'Too many vault imports. Try again later.',
});

// POST /api/admin/import — multipart form with either "archive" (a zip of the
// vault/Publish folder) or "files" (multiple .md files), plus optional
// "dryRun=true". Maintainer-only.
router.post('/import', requireMaintainer, importLimiter, (req, res, next) => {
  uploadFields(req, res, (error) => {
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    const files = collectNotes(
      req.files as { archive?: Express.Multer.File[]; files?: Express.Multer.File[] } | undefined,
    );
    if (!files) {
      res.status(400).json({ error: 'That archive is not a valid zip file' });
      return;
    }
    if (files.length === 0) {
      res.status(400).json({ error: 'No .md files found in the upload' });
      return;
    }

    const dryRun = req.body?.dryRun === 'true' || req.body?.dryRun === 'on';
    void (async () => {
      try {
        const result = await processVaultFiles(files, { dryRun });
        res.json(result);
      } catch (error) {
        next(error);
      }
    })();
  });
});

export default router;