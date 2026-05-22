import express from 'express';
import Clip from '../models/Clip.js';
import auth from '../middleware/auth.js';
const router = express.Router();

router.get('/', auth, async (req,res) => {
  try {
    const { search, sort='newest' } = req.query;
    let q = { user: req.user._id };
    if (search) q.$or = [{ title:{$regex:search,$options:'i'} },{ content:{$regex:search,$options:'i'} }];
    const clips = await Clip.find(q).sort(sort==='oldest'?{createdAt:1}:{createdAt:-1});
    res.json({ clips });
  } catch { res.status(500).json({ message: 'Failed to fetch clips.' }); }
});

router.post('/', auth, async (req,res) => {
  try {
    const { title, content, isPublic, language } = req.body;
    if (!content?.trim()) return res.status(400).json({ message: 'Content is required.' });
    const clip = await Clip.create({
      title: title?.trim() || 'Untitled Clip',
      content: content.trim(),
      user: req.user._id,
      isPublic: isPublic || false,
      language: language || 'plain',
    });
    res.status(201).json({ message: 'Clip created!', clip });
  } catch(e) {
    if (e.name==='ValidationError') return res.status(400).json({ message: Object.values(e.errors)[0].message });
    res.status(500).json({ message: 'Failed to create clip.' });
  }
});

// Public access by slug (link)
router.get('/public/:slug', async (req,res) => {
  try {
    const clip = await Clip.findOne({ slug:req.params.slug, isPublic:true }).populate('user','username');
    if (!clip) return res.status(404).json({ message: 'Clip not found.' });
    clip.views += 1; await clip.save();
    res.json({ clip });
  } catch { res.status(500).json({ message: 'Failed to fetch clip.' }); }
});

router.get('/:id', auth, async (req,res) => {
  try {
    const clip = await Clip.findOne({ _id:req.params.id, user:req.user._id });
    if (!clip) return res.status(404).json({ message: 'Clip not found.' });
    res.json({ clip });
  } catch { res.status(500).json({ message: 'Failed to fetch clip.' }); }
});

router.put('/:id', auth, async (req,res) => {
  try {
    const { title, content, isPublic, language } = req.body;
    if (!content?.trim()) return res.status(400).json({ message: 'Content is required.' });
    const clip = await Clip.findOne({ _id:req.params.id, user:req.user._id });
    if (!clip) return res.status(404).json({ message: 'Clip not found.' });
    clip.title    = title?.trim() || 'Untitled Clip';
    clip.content  = content.trim();
    clip.language = language || 'plain';
    clip.isPublic = isPublic !== undefined ? isPublic : clip.isPublic;
    // slug & token auto-generated in pre('save') when isPublic becomes true
    await clip.save();
    res.json({ message: 'Clip updated!', clip });
  } catch { res.status(500).json({ message: 'Failed to update clip.' }); }
});

router.delete('/:id', auth, async (req,res) => {
  try {
    const clip = await Clip.findOneAndDelete({ _id:req.params.id, user:req.user._id });
    if (!clip) return res.status(404).json({ message: 'Clip not found.' });
    res.json({ message: 'Clip deleted.' });
  } catch { res.status(500).json({ message: 'Failed to delete clip.' }); }
});

export default router;
