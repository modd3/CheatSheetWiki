import { Router } from 'express';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { prisma } from '../prisma.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireContributorAccount, requireMaintainer } from '../lib/auth.js';

const router = Router();

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, _file, cb) => {
    // Accept anything here and validate the real format by magic bytes below,
    // so clients that send application/octet-stream are not rejected.
    cb(null, true);
  },
});

const uploadSingle: RequestHandler = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    next();
  });
};

function detectImageMimeType(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSignature.every((byte, index) => buffer[index] === byte)) return 'image/png';
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buffer.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  return null;
}

async function storeImage(file: Express.Multer.File) {
  const mimeType = detectImageMimeType(file.buffer);
  if (!mimeType) {
    throw Object.assign(new Error('File is not a valid JPEG, PNG, WebP, or GIF image'), {
      status: 400,
    });
  }
  const media = await prisma.media.create({
    data: { mimeType, data: new Uint8Array(file.buffer) },
    select: { id: true, mimeType: true },
  });
  return { id: media.id, url: `/api/media/${media.id}`, mimeType: media.mimeType };
}

// POST /api/media — any signed-in contributor uploads an image (avatars,
// article images). Returns the media id and a public URL.
router.post('/', requireContributorAccount, (req, res, next) => {
  uploadSingle(req, res, () => {
    void (async () => {
      if (!req.file) {
        res.status(400).json({ error: 'An image file is required (form field "image")' });
        return;
      }
      try {
        res.status(201).json(await storeImage(req.file));
      } catch (error) {
        next(error);
      }
    })();
  });
});

// POST /api/media/photo — maintainer uploads for the photo gallery.
router.post('/photo', requireMaintainer, (req, res, next) => {
  uploadSingle(req, res, () => {
    void (async () => {
      if (!req.file) {
        res.status(400).json({ error: 'An image file is required (form field "image")' });
        return;
      }
      try {
        res.status(201).json(await storeImage(req.file));
      } catch (error) {
        next(error);
      }
    })();
  });
});

// GET /api/media/:id — public, immutable content-addressed by row id.
router.get('/:id', asyncHandler(async (req, res) => {
  const media = await prisma.media.findUnique({
    where: { id: req.params.id },
    select: { mimeType: true, data: true },
  });
  if (!media) {
    res.status(404).json({ error: 'Image not found' });
    return;
  }
  res.setHeader('Content-Type', media.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(media.data);
}));

export default router;