import express from 'express';
import Video from '../models/Video.js';
import auth from '../middleware/auth.js';
import { uploadVideo, uploadToCloudinary, cloudinary } from '../middleware/upload.js';

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const { search, sort = 'newest', visibility } = req.query;
    let query = { user: req.user._id };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ description:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} }];
    if (visibility === 'public') query.isPublic = true;
    if (visibility === 'private') query.isPublic = false;
    const videos = await Video.find(query).sort(sort === 'oldest' ? {createdAt:1} : {createdAt:-1});
    res.json({ videos });
  } catch { res.status(500).json({ message: 'Failed to fetch videos.' }); }
});

router.get('/public', async (req, res) => {
  try {
    const { search, sort = 'newest', page = 1 } = req.query;
    const limit = 12;
    let query = { isPublic: true };
    if (search) query.$or = [{ title:{$regex:search,$options:'i'} },{ tags:{$in:[new RegExp(search,'i')]} }];
    const sortOption = sort === 'popular' ? {views:-1} : sort === 'oldest' ? {createdAt:1} : {createdAt:-1};
    const total = await Video.countDocuments(query);
    const videos = await Video.find(query).sort(sortOption).skip((page-1)*limit).limit(limit).populate('user','username');
    res.json({ videos, total, pages: Math.ceil(total/limit) });
  } catch { res.status(500).json({ message: 'Failed to fetch public videos.' }); }
});

router.post('/', auth, (req, res) => {
  uploadVideo(req, res, async (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    try {
      const { title, description, isPublic, tags } = req.body;
      const result = await uploadToCloudinary(req.file.buffer, {
        folder: 'sharetxt/videos',
        resource_type: 'video',
        public_id: `video_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,
      });
      const video = await Video.create({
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
      res.status(201).json({ message: 'Video uploaded!', video });
    } catch (e) { res.status(500).json({ message: 'Failed to save video: ' + e.message }); }
  });
});

router.get('/public/:slug', async (req, res) => {
  try {
    const video = await Video.findOne({ slug: req.params.slug, isPublic: true }).populate('user','username');
    if (!video) return res.status(404).json({ message: 'Video not found or is private.' });
    video.views += 1; await video.save();
    res.json({ video });
  } catch { res.status(500).json({ message: 'Failed to fetch video.' }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const video = await Video.findOne({ _id: req.params.id, user: req.user._id });
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    res.json({ video });
  } catch { res.status(500).json({ message: 'Failed to fetch video.' }); }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isPublic, tags } = req.body;
    const video = await Video.findOne({ _id: req.params.id, user: req.user._id });
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    video.title = title?.trim() || video.title;
    video.description = description?.trim() ?? video.description;
    if (isPublic !== undefined) {
      if (isPublic && !video.isPublic && !video.slug) video.slug = Math.random().toString(36).substring(2,10);
      video.isPublic = isPublic;
    }
    if (tags !== undefined) video.tags = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    await video.save();
    res.json({ message: 'Video updated!', video });
  } catch { res.status(500).json({ message: 'Failed to update video.' }); }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const video = await Video.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    if (video.cloudinaryId) { try { await cloudinary.uploader.destroy(video.cloudinaryId, { resource_type: 'video' }); } catch (_) {} }
    res.json({ message: 'Video deleted.' });
  } catch { res.status(500).json({ message: 'Failed to delete video.' }); }
});

export default router;
