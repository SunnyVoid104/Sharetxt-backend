import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { Readable } from 'stream';

// Cloudinary is configured LAZILY — called on first upload,
// by which time dotenv.config() has already run in index.js.
let configured = false;
function ensureConfigured() {
  if (configured) return;
  const name   = process.env.CLOUDINARY_CLOUD_NAME;
  const key    = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!name || !key || !secret) {
    throw new Error(
      `Cloudinary env vars missing. Check your .env file.\n` +
      `  CLOUDINARY_CLOUD_NAME = ${name || 'MISSING'}\n` +
      `  CLOUDINARY_API_KEY    = ${key    ? '(set)' : 'MISSING'}\n` +
      `  CLOUDINARY_API_SECRET = ${secret ? '(set)' : 'MISSING'}`
    );
  }
  cloudinary.config({ cloud_name: name, api_key: key, api_secret: secret });
  configured = true;
}

export { cloudinary };

/* ── multer — keep files in memory, stream to Cloudinary manually ── */
const memStorage = multer.memoryStorage();

/* ── Stream a buffer to Cloudinary, return the upload result ── */
export function uploadToCloudinary(buffer, options) {
  ensureConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
    Readable.from(buffer).pipe(stream);
  });
}

/* ── Filters ── */
const imgFilter = (req, file, cb) => {
  const ok = ['image/jpeg','image/jpg','image/png','image/gif','image/webp'];
  ok.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Invalid image type. Allowed: JPEG, PNG, GIF, WebP'), false);
};

const vidFilter = (req, file, cb) => {
  const ok = ['video/mp4','video/webm','video/ogg','video/quicktime','video/x-msvideo'];
  ok.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Invalid video type. Allowed: MP4, WebM, OGG, MOV, AVI'), false);
};

const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip','application/x-zip-compressed','application/x-rar-compressed',
  'application/x-7z-compressed','application/x-tar','application/gzip',
  'text/plain','text/csv','text/html','text/markdown',
  'application/json','application/xml','text/xml',
  'application/javascript','application/octet-stream',
];
const ALLOWED_EXTS = [
  'pdf','doc','docx','xls','xlsx','ppt','pptx',
  'zip','rar','7z','tar','gz',
  'txt','csv','html','md','json','xml',
  'js','ts','py','rb','go','rs','java','cpp','c','h','css','sql',
];

const rawFilter = (req, file, cb) => {
  const ext = file.originalname.split('.').pop().toLowerCase();
  (ALLOWED_FILE_TYPES.includes(file.mimetype) || ALLOWED_EXTS.includes(ext))
    ? cb(null, true)
    : cb(new Error(`Unsupported file type: .${ext}`), false);
};

/* ── Multer instances ── */
export const uploadPhoto = multer({
  storage: memStorage, fileFilter: imgFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
}).single('file');

export const uploadVideo = multer({
  storage: memStorage, fileFilter: vidFilter,
  limits: { fileSize: 200 * 1024 * 1024 },
}).single('file');

export const uploadFile = multer({
  storage: memStorage, fileFilter: rawFilter,
  limits: { fileSize: 100 * 1024 * 1024 },
}).single('file');
