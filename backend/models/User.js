const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER' },
  charityPercent: { type: Number, default: 10, min: 10, max: 50 },
  selectedCharityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Charity', default: null },
  avatar: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
