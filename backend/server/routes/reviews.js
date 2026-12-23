const express = require('express');
const { body, validationResult } = require('express-validator');
const Review = require('../models/Review');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const { sort = '-createdAt', limit = 20 } = req.query;
    const reviews = await Review.find()
      .sort(sort)
      .limit(parseInt(limit))
      .lean();
    res.json({ count: reviews.length, reviews });
  } catch (error) {
    res.status(500).json({ error: 'Reviews load nahi ho paye.' });
  }
});

router.post('/', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating 1-5 ke beech honi chahiye.'),
  body('comment').trim().isLength({ min: 5, max: 500 }).withMessage('Comment 5-500 characters ki honi chahiye.'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { rating, comment } = req.body;
    const review = new Review({
      userId: req.user._id,
      userName: req.user.name,
      userPic: req.user.profilePic || '',
      rating,
      comment,
      verified: req.user.loginCount > 5,
    });

    await review.save();
    res.status(201).json({ message: 'Review post ho gaya! Shukriya.', review });
  } catch (error) {
    console.error('Review error:', error);
    res.status(500).json({ error: 'Review post nahi ho paya.' });
  }
});

router.post('/:id/helpful', async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $inc: { helpful: 1 } },
      { new: true }
    );
    if (!review) return res.status(404).json({ error: 'Review nahi mili.' });
    res.json({ helpful: review.helpful });
  } catch (error) {
    res.status(500).json({ error: 'Helpful count update nahi ho paya.' });
  }
});

module.exports = router;
