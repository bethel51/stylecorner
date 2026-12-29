const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  email: { type: String, required: true },
  name: { type: String, default: 'Customer' },
  item: { type: String, required: true },
  price: { type: Number, required: true },
  totalPrice: { type: Number },
  address: { type: String, required: true },
  state: { type: String, default: '' },
  lga: { type: String, default: '' },
  street: { type: String, default: '' },
  houseNumber: { type: String, default: '' },
  phone: { type: String, required: true },
  status: { type: String, default: 'processing' },
  trackingStatus: { type: String, default: 'Order Placed' },
  trackingNumber: { type: String, default: '' },
  estimatedDelivery: { type: String, default: '' },
  orderChannel: { type: String, enum: ['store', 'food'], default: 'store' },
  sellerType: { type: String, enum: ['admin', 'vendor', 'food_vendor'], default: 'admin' },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  vendorName: { type: String, default: 'StyleCorner Official Atelier' },
  items: [
    {
      productId: { type: String, default: '' },
      title: { type: String, default: '' },
      price: { type: Number, default: 0 },
      quantity: { type: Number, default: 1 },
      image: { type: String, default: '' },
      sellerType: { type: String, default: 'admin' },
      vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      vendorName: { type: String, default: 'StyleCorner Official Atelier' },
      orderChannel: { type: String, default: 'store' }
    }
  ],
  paymentStatus: { type: String, default: 'pending' },
  paymentMethod: { type: String, default: 'wallet' },
  paymentRef: { type: String }, // For Paystack reference
  paymentGroupRef: { type: String, default: '' },
  escrowStatus: { type: String, enum: ['none', 'held', 'released', 'refunded'], default: 'none' },
  escrowHeldAt: { type: Date },
  escrowReleased: { type: Boolean, default: false },
  escrowReleasedAt: { type: Date },
  messages: [
    {
      sender: { type: String, required: true },
      senderRole: { type: String, default: 'customer' },
      text: { type: String, required: true },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  createdAt: { type: Date, default: Date.now }
});

orderSchema.index({ email: 1, createdAt: -1 });
orderSchema.index({ vendorId: 1, orderChannel: 1, sellerType: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ trackingNumber: 1 });

module.exports = mongoose.model('Order', orderSchema);

