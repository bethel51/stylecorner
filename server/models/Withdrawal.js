const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userEmail: { type: String, required: true },
  expertName: { type: String, required: true },
  userRole: { type: String, default: 'customer' },
  amount: { type: Number, required: true },
  bankName: { type: String, required: true },
  bankCode: { type: String, required: true },
  accountNumber: { type: String, required: true },
  accountName: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'rejected', 'failed'],
    default: 'processing',
  },
  transferMode: { type: String, default: 'instant_paystack' },
  reference: { type: String },
  paystackRecipientCode: { type: String },
  paystackTransferCode: { type: String },
  rejectionReason: { type: String },
  createdAt: { type: Date, default: Date.now },
  settledAt: { type: Date },
});

withdrawalSchema.index({ userId: 1, createdAt: -1 });
withdrawalSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Withdrawal', withdrawalSchema);
