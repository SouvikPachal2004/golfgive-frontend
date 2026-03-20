const mongoose = require('mongoose');

const charitySchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  cause: { type: String, required: true },
  description: { type: String, required: true },
  image: { type: String, default: null },
  featured: { type: Boolean, default: false },
  totalRaised: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Charity', charitySchema);
