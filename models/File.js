import mongoose from 'mongoose';
import { generateToken } from './Clip.js';

export function categoriseFile(filename, mimetype) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  const cats = {
    pdf:  { category:'PDF',          icon:'📄' }, doc:  { category:'Word',         icon:'📝' },
    docx: { category:'Word',         icon:'📝' }, xls:  { category:'Spreadsheet',  icon:'📊' },
    xlsx: { category:'Spreadsheet',  icon:'📊' }, ppt:  { category:'Presentation', icon:'📊' },
    pptx: { category:'Presentation', icon:'📊' }, zip:  { category:'Archive',      icon:'🗜️'  },
    rar:  { category:'Archive',      icon:'🗜️'  }, '7z': { category:'Archive',      icon:'🗜️'  },
    tar:  { category:'Archive',      icon:'🗜️'  }, gz:   { category:'Archive',      icon:'🗜️'  },
    txt:  { category:'Text',         icon:'📃' }, md:   { category:'Markdown',     icon:'📃' },
    csv:  { category:'CSV',          icon:'📋' }, json: { category:'JSON',         icon:'🔧' },
    xml:  { category:'XML',          icon:'🔧' }, html: { category:'HTML',         icon:'🌐' },
    css:  { category:'CSS',          icon:'🎨' }, js:   { category:'JavaScript',   icon:'⚙️'  },
    ts:   { category:'TypeScript',   icon:'⚙️'  }, py:   { category:'Python',       icon:'🐍' },
    rb:   { category:'Ruby',         icon:'💎' }, java: { category:'Java',         icon:'☕' },
    go:   { category:'Go',           icon:'🐹' }, rs:   { category:'Rust',         icon:'🦀' },
    sql:  { category:'SQL',          icon:'🗄️'  },
  };
  return cats[ext] || { category:'File', icon:'📁' };
}

const fileSchema = new mongoose.Schema({
  title:        { type:String, trim:true, maxlength:100, default:'Untitled File' },
  description:  { type:String, trim:true, maxlength:500, default:'' },
  originalName: { type:String, required:true },
  filename:     { type:String, required:true },
  cloudinaryId: { type:String, required:true },
  mimetype:     { type:String, required:true },
  size:         { type:Number, required:true },
  url:          { type:String, required:true },
  extension:    { type:String, required:true },
  category:     { type:String, required:true },
  icon:         { type:String, default:'📁' },
  user:         { type:mongoose.Schema.Types.ObjectId, ref:'User', required:true },
  isPublic:     { type:Boolean, default:false },
  slug:         { type:String, unique:true, sparse:true },
  token:        { type:String, unique:true, sparse:true }, // 5-digit share token
  views:        { type:Number, default:0 },
  downloads:    { type:Number, default:0 },
  tags:         [{ type:String, trim:true }],
}, { timestamps:true });

fileSchema.pre('save', async function(next) {
  if (this.isPublic) {
    if (!this.slug)  this.slug  = Math.random().toString(36).substring(2, 10);
    if (!this.token) this.token = await generateToken(this.constructor);
  }
  next();
});

export default mongoose.model('File', fileSchema);
