const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

router.post('/register', [
  body('name').trim().isLength({ min: 2 }).withMessage('Naam kam se kam 2 characters ka hona chahiye.'),
  body('email').isEmail().withMessage('Sahi email address daalein.'),
  body('password').isLength({ min: 6 }).withMessage('Password kam se kam 6 characters ka hona chahiye.'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, email, password, phone, city, province, farmSize, farmUnit, crops, livestock, language } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Is email se pehle account ban chuka hai.' });
    }

    const user = new User({
      name, email, password, phone, city, province, farmSize, farmUnit,
      crops: crops || [], livestock: livestock || [], language: language || 'ur'
    });

    await user.save();
    const token = generateToken(user._id);

    res.status(201).json({
      message: 'Account ban gaya! Kissan Smart mein khush amdeed.',
      token,
      user
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Server mein masla. Dobara try karein.' });
  }
});

router.post('/login', [
  body('email').isEmail().withMessage('Sahi email address daalein.'),
  body('password').notEmpty().withMessage('Password zaroori hai.'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Email ya password galat hai.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Email ya password galat hai.' });
    }

    user.lastLogin = new Date();
    user.loginCount += 1;
    await user.save();

    const token = generateToken(user._id);

    res.json({
      message: 'Login ho gaya! Khush amdeed wapis.',
      token,
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server mein masla. Dobara try karein.' });
  }
});

router.get('/me', auth, async (req, res) => {
  res.json({ user: req.user });
});

router.put('/me', auth, async (req, res) => {
  try {
    const allowedUpdates = ['name', 'phone', 'city', 'province', 'farmSize', 'farmUnit', 'crops', 'livestock', 'profilePic', 'language', 'notifications', 'darkMode'];
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ message: 'Profile update ho gayi!', user });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Profile update nahi ho payi.' });
  }
});

router.post('/change-password', auth, [
  body('currentPassword').notEmpty().withMessage('Current password zaroori hai.'),
  body('newPassword').isLength({ min: 6 }).withMessage('Naya password kam se kam 6 characters ka hona chahiye.'),
], async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password galat hai.' });
    }
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password change ho gaya!' });
  } catch (error) {
    res.status(500).json({ error: 'Password change nahi ho paya.' });
  }
});

module.exports = router;
