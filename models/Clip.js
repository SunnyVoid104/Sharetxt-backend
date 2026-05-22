import mongoose from 'mongoose';

// Generate a unique 5-digit numeric token
async function generateToken(Model) {
  let token, exists = true;
  while (exists) {
    token = String(Math.floor(10000 + Math.random() * 90000)); // 10000–99999
    exists = await Model.exists({ token });
  }
  return token;
}

const clipSchema = new mongoose.Schema({
  title:    { type: String, trim: true, maxlength: 100, default: 'Untitled Clip' },
  content:  { type: String, required: true, maxlength: 50000 },
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isPublic: { type: Boolean, default: false },
  slug:     { type: String, unique: true, sparse: true },
  token:    { type: String, unique: true, sparse: true }, // 5-digit share token
  language: { type: String, default: 'plain' },
  views:    { type: Number, default: 0 },
}, { timestamps: true });

clipSchema.pre('save', async function(next) {
  if (this.isPublic) {
    if (!this.slug)  this.slug  = Math.random().toString(36).substring(2, 9);
    if (!this.token) this.token = await generateToken(this.constructor);
  }
  next();
});

export default mongoose.model('Clip', clipSchema);
export { generateToken };
