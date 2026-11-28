const mongoose = require('mongoose');

const referralSchema = new mongoose.Schema({
  referrer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referralCode: { type: String, required: true, uppercase: true, trim: true },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  rewardAmount: { type: Number, default: 2000 },
  rewardCredited: { type: Boolean, default: false },
  rewardCreditedAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Referral', referralSchema);
