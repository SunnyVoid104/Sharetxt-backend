import jwt from 'jsonwebtoken';
import User from '../models/User.js';
export default async function auth(req, res, next) {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ message: 'No token provided.' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id).select('-password');
    if (!user) return res.status(401).json({ message: 'Token invalid.' });
    req.user = user;
    next();
  } catch { res.status(401).json({ message: 'Token invalid.' }); }
}
