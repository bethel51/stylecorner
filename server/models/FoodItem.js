const mongoose = require('mongoose');

const foodItemSchema = new mongoose.Schema({
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vendorName: { type: String, required: true },
  vendorState: { type: String, default: '' },
  vendorAddress: { type: String, default: '' },
  vendorPhone: { type: String, default: '' },
  title: { type: String, required: true },
  category: { type: String, default: 'Meals' },
  price: { type: Number, required: true },
  prepTime: { type: String, default: '25 mins' },
  desc: { type: String, default: '' },
  image: { type: String, required: true },
  isAvailable: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

foodItemSchema.index({ vendorId: 1, createdAt: -1 });
foodItemSchema.index({ isAvailable: 1, createdAt: -1 });

module.exports = mongoose.model('FoodItem', foodItemSchema);
