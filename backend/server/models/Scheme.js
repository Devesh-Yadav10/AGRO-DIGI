const mongoose = require('mongoose');

const schemeSchema = new mongoose.Schema({
  title: { type: String, required: true },
  titleUrdu: { type: String, default: '' },
  desc: { type: String, required: true },
  descUrdu: { type: String, default: '' },
  tag: { type: String, required: true },
  category: { type: String, enum: ['income', 'insurance', 'credit', 'water', 'soil', 'digital', 'subsidy'], required: true },
  link: { type: String, default: '#' },
  image: { type: String, default: '' },
  eligibility: { type: String, default: '' },
  deadline: { type: Date },
  province: { type: String, default: 'all' },
  isActive: { type: Boolean, default: true },
  viewCount: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Scheme', schemeSchema);
