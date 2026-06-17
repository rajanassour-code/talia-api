import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();

// Only products and team photos are dynamic — backgrounds are static
const ALLOWED_FOLDERS = ['products', 'team'];

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const folder = ALLOWED_FOLDERS.includes(req.params.folder)
      ? req.params.folder
      : 'products';
    const dest = path.join(__dirname, '..', 'uploads', folder);
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9-_]/g, '-')
      .slice(0, 40);
    cb(null, `${base}-${Date.now()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed (jpg, jpeg, png, webp, gif, svg)'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
});

// POST /api/upload/:folder  (folder = products | team)
router.post('/:folder', (req, res) => {
  if (!ALLOWED_FOLDERS.includes(req.params.folder)) {
    return res.status(400).json({ error: `folder must be one of: ${ALLOWED_FOLDERS.join(', ')}` });
  }

  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const url = `/uploads/${req.params.folder}/${req.file.filename}`;
    res.json({ url, filename: req.file.filename });
  });
});

// GET /api/upload/:folder — list uploaded files
router.get('/:folder', (req, res) => {
  if (!ALLOWED_FOLDERS.includes(req.params.folder)) {
    return res.status(400).json({ error: 'Invalid folder' });
  }
  const dir = path.join(__dirname, '..', 'uploads', req.params.folder);
  fs.mkdirSync(dir, { recursive: true });
  const files = fs.readdirSync(dir)
    .filter(f => !f.startsWith('.'))
    .map(f => ({ filename: f, url: `/uploads/${req.params.folder}/${f}` }));
  res.json(files);
});

// DELETE /api/upload/:folder/:filename
router.delete('/:folder/:filename', (req, res) => {
  if (!ALLOWED_FOLDERS.includes(req.params.folder)) {
    return res.status(400).json({ error: 'Invalid folder' });
  }
  const filename = path.basename(req.params.filename);
  const filepath = path.join(__dirname, '..', 'uploads', req.params.folder, filename);
  if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'File not found' });
  fs.unlinkSync(filepath);
  res.json({ success: true });
});

export default router;
