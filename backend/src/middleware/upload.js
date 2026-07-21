const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const { AppError } = require('../utils/errors');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const makeStorage = (subdir) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(process.cwd(), config.upload.dir, subdir);
      ensureDir(dir);
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  });

const maxBytes = config.upload.maxSizeMb * 1024 * 1024;

const csvUpload = multer({
  storage: makeStorage('csv'),
  limits: { fileSize: maxBytes },
  fileFilter: (_req, file, cb) => {
    const ok =
      file.mimetype === 'text/csv' ||
      file.originalname.toLowerCase().endsWith('.csv') ||
      file.mimetype === 'application/vnd.ms-excel';
    if (!ok) return cb(new AppError('Only CSV files are allowed', 400));
    cb(null, true);
  },
});

const attachmentUpload = multer({
  storage: makeStorage('attachments'),
  limits: { fileSize: maxBytes },
  fileFilter: (_req, file, cb) => {
    const blocked = ['.exe', '.bat', '.cmd', '.sh', '.ps1'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (blocked.includes(ext)) {
      return cb(new AppError('Executable files are not allowed', 400));
    }
    cb(null, true);
  },
});

module.exports = { csvUpload, attachmentUpload };
