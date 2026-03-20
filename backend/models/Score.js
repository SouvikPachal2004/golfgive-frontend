const mongoose = require('mongoose');

const scoreSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  value: { type: Number, required: true, min: 1, max: 45 },
  date: { type: Date, required: true },
  course: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Score', scoreSchema);
