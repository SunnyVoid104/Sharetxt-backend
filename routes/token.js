import express from 'express';
import Clip  from '../models/Clip.js';
import Photo from '../models/Photo.js';
import Video from '../models/Video.js';
import File  from '../models/File.js';

const router = express.Router();

/* ── GET /api/token/:token ─────────────────────────────────────────
   Looks up a 5-digit token across all public content types.
   Returns { type, slug, data } so the frontend can redirect to the
   right public page, or render the content inline on the lookup page.
───────────────────────────────────────────────────────────────────── */
router.get('/:token', async (req, res) => {
  const { token } = req.params;

  // Validate: must be exactly 5 digits
  if (!/^\d{5}$/.test(token)) {
    return res.status(400).json({ message: 'Token must be a 5-digit number.' });
  }

  try {
    // Search all four collections in parallel
    const [clip, photo, video, file] = await Promise.all([
      Clip .findOne({ token, isPublic: true }).populate('user', 'username'),
      Photo.findOne({ token, isPublic: true }).populate('user', 'username'),
      Video.findOne({ token, isPublic: true }).populate('user', 'username'),
      File .findOne({ token, isPublic: true }).populate('user', 'username'),
    ]);

    if (clip) {
      clip.views += 1;
      await clip.save();
      return res.json({ type: 'clip', slug: clip.slug, data: clip });
    }
    if (photo) {
      photo.views += 1;
      await photo.save();
      return res.json({ type: 'photo', slug: photo.slug, data: photo });
    }
    if (video) {
      video.views += 1;
      await video.save();
      return res.json({ type: 'video', slug: video.slug, data: video });
    }
    if (file) {
      file.views += 1;
      await file.save();
      return res.json({ type: 'file', slug: file.slug, data: file });
    }

    return res.status(404).json({ message: 'No content found for this token.' });
  } catch (e) {
    res.status(500).json({ message: 'Server error.' });
  }
});

export default router;
