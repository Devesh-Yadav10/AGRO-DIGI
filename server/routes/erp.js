const express = require('express');
const mongoose = require('mongoose');
const FarmRecord = require('../models/FarmRecord');
const router = express.Router();

function requireMongo(req, res, next) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: 'ERP ke liye MongoDB connection zaroori hai.' });
  next();
}

router.use(requireMongo);

router.get('/summary', async (req, res) => {
  const owner = req.user._id;
  const [totals, pendingTasks, recent] = await Promise.all([
    FarmRecord.aggregate([
      { $match: { owner } },
      { $group: { _id: '$type', amount: { $sum: '$amount' }, quantity: { $sum: '$quantity' }, count: { $sum: 1 } } },
    ]),
    FarmRecord.countDocuments({ owner, type: 'task', status: { $in: ['pending', 'in-progress'] } }),
    FarmRecord.find({ owner }).sort({ date: -1, createdAt: -1 }).limit(8),
  ]);
  const map = Object.fromEntries(totals.map(x => [x._id, x]));
  const revenue = map.sale?.amount || 0;
  const expenses = map.expense?.amount || 0;
  res.json({ revenue, expenses, profit: revenue - expenses, inventoryValue: map.inventory?.amount || 0, pendingTasks, recent });
});

router.get('/records', async (req, res) => {
  const filter = { owner: req.user._id };
  if (req.query.type) filter.type = req.query.type;
  const records = await FarmRecord.find(filter).sort({ date: -1, createdAt: -1 }).limit(250);
  res.json({ count: records.length, records });
});

router.post('/records', async (req, res) => {
  const allowed = ['type', 'title', 'category', 'quantity', 'unit', 'amount', 'date', 'dueDate', 'status', 'notes'];
  const input = Object.fromEntries(allowed.filter(k => req.body[k] !== undefined).map(k => [k, req.body[k]]));
  const record = await FarmRecord.create({ ...input, owner: req.user._id });
  res.status(201).json({ message: 'ERP record save ho gaya.', record });
});

router.put('/records/:id', async (req, res) => {
  const allowed = ['title', 'category', 'quantity', 'unit', 'amount', 'date', 'dueDate', 'status', 'notes'];
  const update = Object.fromEntries(allowed.filter(k => req.body[k] !== undefined).map(k => [k, req.body[k]]));
  const record = await FarmRecord.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, update, { new: true, runValidators: true });
  if (!record) return res.status(404).json({ error: 'Record nahi mila.' });
  res.json({ message: 'Record update ho gaya.', record });
});

router.delete('/records/:id', async (req, res) => {
  const record = await FarmRecord.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!record) return res.status(404).json({ error: 'Record nahi mila.' });
  res.json({ message: 'Record delete ho gaya.' });
});

module.exports = router;
