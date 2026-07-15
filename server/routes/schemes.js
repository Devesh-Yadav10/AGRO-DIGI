const express = require('express');
const Scheme = require('../models/Scheme');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, province, active = 'true' } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (province) filter.province = { $in: [province, 'all'] };
    if (active === 'true') filter.isActive = true;

    const schemes = await Scheme.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ count: schemes.length, schemes });
  } catch (error) {
    res.status(500).json({ error: 'Schemes load nahi ho payeen.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const scheme = await Scheme.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true }
    );
    if (!scheme) return res.status(404).json({ error: 'Scheme nahi mili.' });
    res.json({ scheme });
  } catch (error) {
    res.status(500).json({ error: 'Scheme load nahi ho payi.' });
  }
});

module.exports = router;
