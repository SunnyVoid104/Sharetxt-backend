import express from 'express';
import File, { categoriseFile } from '../models/File.js';
import auth from '../middleware/auth.js';
import { uploadFile, uploadToCloudinary, cloudinary } from '../middleware/upload.js';

const router = express.Router();
const SORT_MAP = { newest:{createdAt:-1}, oldest:{createdAt:1}, largest:{size:-1}, smallest:{size:1}, name:{title:1} };

router.get('/', auth, async (req, res) => {
  try {
    const { search, sort = 'newest', category, visibility } = req.query;
    const query = { user: req.user._id };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ description:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} },{ originalName:{$regex:search,$options:'i'} }];
    if (category) query.category = category;
    if (visibility === 'public') query.isPublic = true;
    if (visibility === 'private') query.isPublic = false;
    const files = await File.find(query).sort(SORT_MAP[sort] || SORT_MAP.newest);
    res.json({ files });
  } catch { res.status(500).json({ message: 'Failed to fetch files.' }); }
});

router.get('/public', async (req, res) => {
  try {
    const { search, sort = 'newest', page = 1, category } = req.query;
    const limit = 20;
    const query = { isPublic: true };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} }];
    if (category) query.category = category;
    const total = await File.countDocuments(query);
    const files = await File.find(query).sort(SORT_MAP[sort] || SORT_MAP.newest).skip((page-1)*limit).limit(limit).populate('user','username');
    res.json({ files, total, pages: Math.ceil(total/limit) });
  } catch { res.status(500).json({ message: 'Failed to fetch files.' }); }
});

router.post('/', auth, (req, res) => {
  uploadFile(req, res, async (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    try {
      const { title, description, isPublic, tags } = req.body;
      const ext = req.file.originalname.split('.').pop().toLowerCase();
      const { category, icon } = categoriseFile(req.file.originalname, req.file.mimetype);

      const result = await uploadToCloudinary(req.file.buffer, {
        folder: 'sharetxt/files',
        resource_type: 'raw',
        public_id: `file_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
        use_filename: false,
      });

      const file = await File.create({
        title:        title?.trim() || req.file.originalname,
        description:  description?.trim() || '',
        originalName: req.file.originalname,
        filename:     result.public_id,
        cloudinaryId: result.public_id,
        mimetype:     req.file.mimetype,
        size:         req.file.size,
        url:          result.secure_url,
        extension:    ext,
        category,
        icon,
        user:         req.user._id,
        isPublic:     isPublic === 'true' || isPublic === true,
        tags:         tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      });
      res.status(201).json({ message: 'File uploaded!', file });
    } catch (e) { res.status(500).json({ message: 'Failed to save file: ' + e.message }); }
  });
});

router.get('/public/:slug', async (req, res) => {
  try {
    const file = await File.findOne({ slug: req.params.slug, isPublic: true }).populate('user','username');
    if (!file) return res.status(404).json({ message: 'File not found or is private.' });
    file.views += 1; await file.save();
    res.json({ file });
  } catch { res.status(500).json({ message: 'Failed to fetch file.' }); }
});

router.post('/public/:slug/download', async (req, res) => {
  try {
    const file = await File.findOne({ slug: req.params.slug, isPublic: true });
    if (!file) return res.status(404).json({ message: 'File not found.' });
    file.downloads += 1; await file.save();
    res.json({ url: file.url, filename: file.originalName });
  } catch { res.status(500).json({ message: 'Failed to track download.' }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const file = await File.findOne({ _id: req.params.id, user: req.user._id });
    if (!file) return res.status(404).json({ message: 'File not found.' });
    res.json({ file });
  } catch { res.status(500).json({ message: 'Failed to fetch file.' }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isPublic, tags } = req.body;
    const file = await File.findOne({ _id: req.params.id, user: req.user._id });
    if (!file) return res.status(404).json({ message: 'File not found.' });
    file.title       = title?.trim()       || file.title;
    file.description = description?.trim() ?? file.description;
    if (isPublic !== undefined) {
      if (isPublic && !file.isPublic && !file.slug) file.slug = Math.random().toString(36).substring(2,10);
      file.isPublic = isPublic;
    }
    if (tags !== undefined) file.tags = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    await file.save();
    res.json({ message: 'File updated!', file });
  } catch { res.status(500).json({ message: 'Failed to update file.' }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const file = await File.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!file) return res.status(404).json({ message: 'File not found.' });
    try { await cloudinary.uploader.destroy(file.cloudinaryId, { resource_type: 'raw' }); } catch (_) {}
    res.json({ message: 'File deleted.' });
  } catch { res.status(500).json({ message: 'Failed to delete file.' }); }
});

export default router;
