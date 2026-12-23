const express = require('express');
const { body, validationResult } = require('express-validator');
const Contact = require('../models/Contact');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.post('/', [
  body('name').trim().isLength({ min: 2 }).withMessage('Naam zaroori hai.'),
  body('email').isEmail().withMessage('Sahi email daalein.'),
  body('subject').trim().isLength({ min: 3 }).withMessage('Subject zaroori hai.'),
  body('message').trim().isLength({ min: 10, max: 2000 }).withMessage('Message 10-2000 characters ki honi chahiye.'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, email, subject, message, category } = req.body;
    const contact = new Contact({ name, email, subject, message, category: category || 'general' });
    await contact.save();

    res.status(201).json({
      message: 'Message mil gaya! Hum jaldi jawab denge — shukriya.',
      id: contact._id
    });
  } catch (error) {
    console.error('Contact error:', error);
    res.status(500).json({ error: 'Message nahi bheji ja saki.' });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ count: contacts.length, contacts });
  } catch (error) {
    res.status(500).json({ error: 'Messages load nahi ho paye.' });
  }
});

module.exports = router;
