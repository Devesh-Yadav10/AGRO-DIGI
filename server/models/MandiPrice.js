const mongoose = require('mongoose');

const mandiPriceSchema = new mongoose.Schema({
  crop: { type: String, required: true, index: true },
  cropUrdu: { type: String, default: '' },
  market: { type: String, required: true, index: true },
  province: { type: String, required: true, index: true },
  priceMin: { type: Number, required: true },
  priceMax: { type: Number, required: true },
  priceAvg: { type: Number, required: true },
  unit: { type: String, default: 'PKR/40kg' },
  trend: { type: String, enum: ['up', 'down', 'stable'], default: 'stable' },
  changePercent: { type: Number, default: 0 },
  source: { type: String, default: 'Punjab Agriculture Dept' },
  date: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

mandiPriceSchema.index({ crop: 1, market: 1, date: -1 });

module.exports = mongoose.model('MandiPrice', mandiPriceSchema);
