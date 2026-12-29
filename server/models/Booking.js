const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  clientName: { type: String, required: true },
  clientEmail: { type: String, required: true },
  clientPhone: { type: String },
  stylist: { type: String, required: true },
  stylistId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  stylistEmail: { type: String },
  stylistAvatar: { type: String, default: '' },
  clientAvatar: { type: String, default: '' },
  service: { type: String, required: true },
  location: { type: String },
  price: { type: Number, required: true },
  discountApplied: { type: Number, default: 0 },
  date: { type: String, required: true },
  time: { type: String, required: true },
  staff: { type: String }, // Expert who accepted the booking
  paymentStatus: { type: String, default: 'unpaid' },
  escrowStatus: { 
    type: String, 
    enum: ['none', 'held', 'released', 'refunded'], 
    default: 'none' 
  },
  escrowReleasedAt: { type: Date },
  escrowRefundedAt: { type: Date },
  status: { 
    type: String, 
    enum: ['pending', 'accepted', 'completed', 'cancelled', 'rejected'], 
    default: 'pending' 
  },
  checkInCode: { type: String, uppercase: true, trim: true },
  checkInStatus: { type: String, enum: ['pending', 'checked_in', 'completed'], default: 'pending' },
  checkedInAt: { type: Date },
  reminderSent: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  messages: [
    {
      sender: { type: String, required: true },
      senderRole: { type: String, enum: ['customer', 'specialist', 'system'], default: 'customer' },
      text: { type: String, required: true },
      createdAt: { type: Date, default: Date.now }
    }
  ]
});

bookingSchema.index({ clientEmail: 1, createdAt: -1 });
bookingSchema.index({ stylistId: 1, date: 1, status: 1 });
bookingSchema.index({ stylistEmail: 1, createdAt: -1 });
bookingSchema.index({ paymentStatus: 1, createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
