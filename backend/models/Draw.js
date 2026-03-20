const mongoose = require('mongoose');

const drawSchema = new mongoose.Schema({
  month: { type: String, required: true, unique: true }, // e.g. "2026-03"
  year: { type: Number, required: true },
  numbers: { type: [Number], default: [] },
  prizePool: { type: Number, default: 0 },
  drawDate: { type: Date, required: true },
  status: { type: String, enum: ['scheduled', 'completed'], default: 'scheduled' },
  participantCount: { type: Number, default: 0 },
  completedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Draw', drawSchema);
