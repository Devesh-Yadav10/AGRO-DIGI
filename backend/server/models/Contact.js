const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  subject: { type: String, required: true, trim: true },
  message: { type: String, required: true, maxlength: 2000 },
  category: { type: String, enum: ['general', 'bug', 'feature', 'partnership', 'other'], default: 'general' },
  status: { type: String, enum: ['pending', 'read', 'replied'], default: 'pending' },
  repliedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Contact', contactSchema);
