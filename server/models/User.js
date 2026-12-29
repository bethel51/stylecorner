const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  firstname: { type: String, required: true },
  lastname: { type: String, default: '' },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  businessName: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  title: { type: String, default: '' },
  bio: { type: String, default: '' },
  location: { type: String, default: '' },
  state: { type: String, default: '' },
  lga: { type: String, default: '' },
  street: { type: String, default: '' },
  houseNumber: { type: String, default: '' },
  address: { type: String, default: '' },
  businessAddress: { type: String, default: '' },
  role: { type: String, enum: ['customer', 'staff', 'admin', 'expert', 'vendor', 'food_vendor'], default: 'customer' },
  vendorCategory: { type: String, default: '' },
  specialties: [{ type: String }],
  services: [{ name: String, price: String }],
  portfolio: [
    {
      service: { type: String, default: 'General' },
      imageUrl: { type: String, required: true },
      title: { type: String, default: '' },
      description: { type: String, default: '' },
      duration: { type: String, default: '' },
      price: { type: String, default: '' },
      clientNote: { type: String, default: '' },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  walletBalance: { type: Number, default: 0 },
  isVerified: { type: Boolean, default: false },
  isActivated: { type: Boolean, default: false },
  activationPaidAt: { type: Date },
  activationAmount: { type: Number, default: 0 },
  activationReference: { type: String, default: '' },
  manualAccessGranted: { type: Boolean, default: false },
  manualAccessGrantedAt: { type: Date },
  otpCode: { type: String },
  otpExpiresAt: { type: Date },
  hasAcceptedTerms: { type: Boolean, default: false },
  termsAcceptedAt: { type: Date },
  referralCode: { type: String, uppercase: true, trim: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  referralRewardsEarned: { type: Number, default: 0 },
  referralsCount: { type: Number, default: 0 },
  assistantSubscription: {
    active: { type: Boolean, default: false },
    plan: { type: String, default: 'monthly_5200_ngn' },
    priceNgn: { type: Number, default: 5200 },
    currency: { type: String, default: 'NGN' },
    startedAt: { type: Date },
    expiresAt: { type: Date },
    deactivatedAt: { type: Date },
    lastReference: { type: String, default: '' },
    renewalReminderSentForPeriod: { type: Date },
    history: [
      {
        reference: String,
        priceNgn: { type: Number, default: 5200 },
        currency: { type: String, default: 'NGN' },
        startedAt: Date,
        expiresAt: Date,
        createdAt: { type: Date, default: Date.now },
      }
    ]
  },
  coraPreferences: {
    favoriteServices: [{ type: String }],
    preferredArea: { type: String, default: '' },
    budgetRange: { type: String, default: '' },
    styleNotes: [{ type: String }],
    lastIntent: { type: String, default: '' },
    updatedAt: { type: Date },
  },
  coraChatHistory: [
    {
      id: { type: String },
      sender: { type: String, enum: ['user', 'cora'], required: true },
      text: { type: String, default: '' },
      copyDraft: { type: String },
      suggestedAction: {
        label: { type: String },
        path: { type: String },
      },
      expertCards: { type: Array, default: undefined },
      bookingCards: { type: Array, default: undefined },
      supportTicketPrompt: {
        subject: { type: String },
        summary: { type: String },
      },
      timestamp: { type: Number, default: Date.now },
    }
  ],
  createdAt: { type: Date, default: Date.now }
});

userSchema.index({ role: 1, isVerified: 1, isActivated: 1, createdAt: -1 });
userSchema.index({ referralCode: 1 });
userSchema.index({ 'assistantSubscription.active': 1, 'assistantSubscription.expiresAt': 1 });

module.exports = mongoose.model('User', userSchema);
