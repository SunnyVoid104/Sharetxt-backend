import express from 'express';
import Photo from '../models/Photo.js';
import auth from '../middleware/auth.js';
import { uploadPhoto, uploadToCloudinary, cloudinary } from '../middleware/upload.js';

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const { search, sort = 'newest', visibility } = req.query;
    let query = { user: req.user._id };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ description:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} }];
    if (visibility === 'public') query.isPublic = true;
    if (visibility === 'private') query.isPublic = false;
    const photos = await Photo.find(query).sort(sort === 'oldest' ? {createdAt:1} : {createdAt:-1});
    res.json({ photos });
  } catch { res.status(500).json({ message: 'Failed to fetch photos.' }); }
});

router.get('/public', async (req, res) => {
  try {
    const { search, sort = 'newest', page = 1 } = req.query;
    const limit = 20;
    let query = { isPublic: true };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} }];
    const sortOption = sort === 'popular' ? {views:-1} : sort === 'oldest' ? {createdAt:1} : {createdAt:-1};
    const total = await Photo.countDocuments(query);
    const photos = await Photo.find(query).sort(sortOption).skip((page-1)*limit).limit(limit).populate('user','username');
    res.json({ photos, total, pages: Math.ceil(total/limit) });
  } catch { res.status(500).json({ message: 'Failed to fetch public photos.' }); }
});

router.post('/', auth, (req, res) => {
  uploadPhoto(req, res, async (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    try {
      const { title, description, isPublic, tags } = req.body;
      // Stream buffer to Cloudinary
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: 'sharetxt/photos',
        public_id: `photo_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      });
      const photo = await Photo.create({
        title: title?.trim() || req.file.originalname,
        description: description?.trim() || '',
        filename: result.public_id,
        originalName: req.file.originalname,
        cloudinaryId: result.public_id,
        mimetype: req.file.mimetype,
        size: req.file.size,
        url: result.secure_url,
        user: req.user._id,
        isPublic: isPublic === 'true' || isPublic === true,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      });
      res.status(201).json({ message: 'Photo uploaded!', photo });
    } catch (e) { res.status(500).json({ message: 'Failed to save photo: ' + e.message }); }
  });
});

router.get('/public/:slug', async (req, res) => {
  try {
    const photo = await Photo.findOne({ slug: req.params.slug, isPublic: true }).populate('user','username');
    if (!photo) return res.status(404).json({ message: 'Photo not found or is private.' });
    photo.views += 1; await photo.save();
    res.json({ photo });
  } catch { res.status(500).json({ message: 'Failed to fetch photo.' }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const photo = await Photo.findOne({ _id: req.params.id, user: req.user._id });
    if (!photo) return res.status(404).json({ message: 'Photo not found.' });
    res.json({ photo });
  } catch { res.status(500).json({ message: 'Failed to fetch photo.' }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isPublic, tags } = req.body;
    const photo = await Photo.findOne({ _id: req.params.id, user: req.user._id });
    if (!photo) return res.status(404).json({ message: 'Photo not found.' });
    photo.title = title?.trim() || photo.title;
    photo.description = description?.trim() ?? photo.description;
    if (isPublic !== undefined) {
      if (isPublic && !photo.isPublic && !photo.slug) photo.slug = Math.random().toString(36).substring(2,10);
      photo.isPublic = isPublic;
    }
    if (tags !== undefined) photo.tags = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    await photo.save();
    res.json({ message: 'Photo updated!', photo });
  } catch { res.status(500).json({ message: 'Failed to update photo.' }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const photo = await Photo.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!photo) return res.status(404).json({ message: 'Photo not found.' });
    if (photo.cloudinaryId) { try { await cloudinary.uploader.destroy(photo.cloudinaryId); } catch (_) {} }
    res.json({ message: 'Photo deleted.' });
  } catch { res.status(500).json({ message: 'Failed to delete photo.' }); }
});

export default router;
