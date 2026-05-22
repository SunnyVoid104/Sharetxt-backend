import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
const router = express.Router();
const tok = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

router.post('/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username||!email||!password) return res.status(400).json({ message: 'All fields required.' });
    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) return res.status(400).json({ message: exists.email===email ? 'Email already registered.' : 'Username taken.' });
    const user = await User.create({ username, email, password });
    res.status(201).json({ message: 'Account created!', token: tok(user._id), user: { id: user._id, username: user.username, email: user.email } });
  } catch(e) {
    if (e.name==='ValidationError') return res.status(400).json({ message: Object.values(e.errors)[0].message });
    res.status(500).json({ message: 'Server error.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email||!password) return res.status(400).json({ message: 'Email and password required.' });
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !await user.comparePassword(password)) return res.status(400).json({ message: 'Invalid email or password.' });
    res.json({ message: 'Logged in!', token: tok(user._id), user: { id: user._id, username: user.username, email: user.email } });
  } catch { res.status(500).json({ message: 'Server error.' }); }
});

router.get('/me', auth, (req, res) => res.json({ user: req.user }));
export default router;
