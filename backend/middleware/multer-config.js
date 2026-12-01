const multer = require('multer');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, '..', 'images');

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, callback) => {
    if (file.mimetype.startsWith('image/')) {
      callback(null, true);
    } else {
      callback(new Error('Only image files are allowed'));
    }
  },
}).single('image');

module.exports = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!req.file) {
      return next();
    }
    fs.mkdirSync(imagesDir, { recursive: true });
    const baseName = path.parse(req.file.originalname).name.split(' ').join('_');
    const filename = baseName + '_' + Date.now() + '.webp';
    sharp(req.file.buffer)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(imagesDir, filename))
      .then(() => {
        req.file.filename = filename;
        next();
      })
      .catch((err) => res.status(500).json({ error: err.message }));
  });
};
