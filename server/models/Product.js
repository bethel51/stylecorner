const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  price: { type: Number, required: true },
  rating: { type: Number, default: 4.8 },
  desc: { type: String },
  badge: { type: String },
  category: { type: String, default: 'General' },
  image: { type: String, required: true },
  secondaryImage: { type: String, default: '' },
  sellerType: { type: String, enum: ['admin', 'vendor'], default: 'admin' },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  vendorName: { type: String, default: 'StyleCorner Official Atelier' },
  vendorState: { type: String, default: '' },
  vendorAddress: { type: String, default: '' },
  vendorPhone: { type: String, default: '' },
  stock: { type: Number, default: 25 },
  createdAt: { type: Date, default: Date.now }
});

productSchema.index({ sellerType: 1, vendorId: 1, createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('Product', productSchema);
