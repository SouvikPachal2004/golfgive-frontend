const mongoose = require('mongoose');

const winningSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  drawId: { type: mongoose.Schema.Types.ObjectId, ref: 'Draw', required: true },
  matchCount: { type: Number, required: true },
  prizeAmount: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'verified', 'paid', 'rejected'], default: 'pending' },
  verifiedAt: { type: Date, default: null },
  paidAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Winning', winningSchema);
