const mongoose = require('mongoose');

const farmRecordSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['inventory', 'expense', 'sale', 'task'], required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, trim: true, default: 'general' },
  quantity: { type: Number, default: 0, min: 0 },
  unit: { type: String, default: '' },
  amount: { type: Number, default: 0, min: 0 },
  date: { type: Date, default: Date.now },
  dueDate: { type: Date },
  status: { type: String, enum: ['pending', 'in-progress', 'completed', 'cancelled'], default: 'pending' },
  notes: { type: String, maxlength: 1000, default: '' },
}, { timestamps: true });

farmRecordSchema.index({ owner: 1, type: 1, date: -1 });
module.exports = mongoose.model('FarmRecord', farmRecordSchema);
