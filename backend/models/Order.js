// backend/models/Order.js
const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
      cityState: { type: String, default: '', trim: true },
    },
    orderItems: [
      {
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true },
        weight: { type: String, required: true },
        image: { type: String, default: '' },
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      },
    ],
    itemsPrice: { type: Number, required: true },
    discountPrice: { type: Number, default: 0 },
    shippingPrice: { type: Number, default: 0 },
    shippingZone: { type: String, default: 'Standard Delivery' },
    deliverySpeed: {
      type: String,
      enum: ['STANDARD', 'EXPRESS'],
      default: 'STANDARD',
    },
    expressFee: { type: Number, default: 0 },
    estimatedDeliveryDate: { type: String, default: '', trim: true },
    handlingPrice: { type: Number, default: 12 },
    totalPrice: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
    },
    paymentResult: {
      id: { type: String },
      status: { type: String },
    },
    deliveryInstruction: { type: String, default: 'door' },
    gstinNumber: { type: String, default: '' },
    couponCode: { type: String, default: '' },
    courierPartner: { type: String, default: '', trim: true },
    trackingId: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['Preparing Batch', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'],
      default: 'Preparing Batch',
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);