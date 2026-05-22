import mongoose from 'mongoose';
import { generateToken } from './Clip.js';

const videoSchema = new mongoose.Schema({
  title:        { type: String, trim: true, maxlength: 100, default: 'Untitled Video' },
  description:  { type: String, trim: true, maxlength: 1000, default: '' },
  filename:     { type: String, required: true },
  originalName: { type: String, required: true },
  cloudinaryId: { type: String },
  mimetype:     { type: String, required: true },
  size:         { type: Number, required: true },
  url:          { type: String, required: true },
  user:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isPublic:     { type: Boolean, default: false },
  slug:         { type: String, unique: true, sparse: true },
  token:        { type: String, unique: true, sparse: true }, // 5-digit share token
  views:        { type: Number, default: 0 },
  tags:         [{ type: String, trim: true }],
}, { timestamps: true });

videoSchema.pre('save', async function(next) {
  if (this.isPublic) {
    if (!this.slug)  this.slug  = Math.random().toString(36).substring(2, 10);
    if (!this.token) this.token = await generateToken(this.constructor);
  }
  next();
});

export default mongoose.model('Video', videoSchema);
