const multer = require('multer');
const sharp = require('sharp');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, '..', 'images');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  defParamCharset: 'utf8',
  fileFilter: (req, file, callback) => {
    if (file.mimetype.startsWith('image/')) {
      callback(null, true);
    } else {
      callback(new Error('Only image files are allowed'));
    }
  },
}).single('image');

// Nom court, sans accents ni caractères qui casseraient l'URL
const buildFilename = (originalname) => {
  const baseName = path.parse(originalname).name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9-]+/g, '_')
    .slice(0, 50);
  return `${baseName || 'image'}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.webp`;
};

module.exports = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ error: error.message });
    }
    if (!req.file) {
      return next();
    }
    fs.mkdirSync(imagesDir, { recursive: true });
    const filename = buildFilename(req.file.originalname);
    sharp(req.file.buffer)
      .rotate() // applique l'orientation EXIF des photos
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(imagesDir, filename))
      .then(() => {
        req.file.filename = filename;
        next();
      })
      .catch(() => res.status(400).json({ error: 'Invalid image file' }));
  });
};
