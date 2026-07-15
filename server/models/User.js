const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  phone: { type: String, default: '' },
  city: { type: String, default: '' },
  province: { type: String, default: '' },
  farmSize: { type: String, default: '' },
  farmUnit: { type: String, default: 'acres' },
  crops: [{ type: String }],
  livestock: [{ type: String }],
  profilePic: { type: String, default: '' },
  language: { type: String, default: 'ur' },
  notifications: { type: Boolean, default: true },
  darkMode: { type: Boolean, default: false },
  role: { type: String, enum: ['farmer', 'admin'], default: 'farmer' },
  lastLogin: { type: Date },
  loginCount: { type: Number, default: 0 },
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
