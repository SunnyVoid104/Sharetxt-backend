// dotenv MUST be the first thing that runs — before any route/middleware
// imports that read process.env at module evaluation time.
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import authRoutes  from './routes/auth.js';
import clipRoutes  from './routes/clips.js';
import photoRoutes from './routes/photos.js';
import videoRoutes from './routes/videos.js';
import fileRoutes  from './routes/files.js';
import tokenRoutes from './routes/token.js';

const app  = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));
app.use(express.json());

app.use('/api/auth',   authRoutes);
app.use('/api/clips',  clipRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/files',  fileRoutes);
app.use('/api/token',  tokenRoutes);

app.get('/api/health', (_, res) => res.json({ status: 'ok', ts: new Date() }));

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => console.log(`🚀 Server → http://localhost:${PORT}`));
  })
  .catch(e => { console.error('❌ MongoDB error:', e.message); process.exit(1); });
