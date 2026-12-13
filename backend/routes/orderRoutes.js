// backend/routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const { sendOrderEmail } = require('../utils/mailer');

const JWT_SECRET = process.env.JWT_SECRET || 'chicken_pickle_secret_key_2026';
const EXPRESS_DELIVERY_CHARGE = 60;

// Zone-based Indian PIN shipping & estimated delivery date calculator
const calculateZoneShippingAndDate = (pincode, itemsTotal, deliverySpeed = 'STANDARD') => {
  const cleanPin = String(pincode || '').trim();
  const prefix2 = cleanPin.slice(0, 2);
  const isExpress = deliverySpeed === 'EXPRESS';

  let zone = 'Rest of India';
  let baseCharge = 70;
  let transitDays = isExpress ? 3 : 6;

  if (['50', '51', '52', '53'].includes(prefix2)) {
    zone = 'Telangana & AP (Local)';
    baseCharge = 30;
    transitDays = isExpress ? 1 : 2;
  } else if (['56', '60', '40', '11', '70', '38'].includes(prefix2)) {
    zone = 'Metro & South Zone';
    baseCharge = 50;
    transitDays = isExpress ? 2 : 4;
  }

  const shippingPrice = itemsTotal >= 499 ? 0 : baseCharge;
  const expressFee = isExpress ? EXPRESS_DELIVERY_CHARGE : 0;

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + transitDays);
  const estimatedDeliveryDate = targetDate.toISOString().slice(0, 10); // YYYY-MM-DD

  return {
    shippingPrice,
    expressFee,
    baseCharge,
    zone,
    estimatedDeliveryDate,
  };
};

const requireAdmin = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Admin authorization required' });
    }
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    if (!decoded.isAdmin && decoded.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access denied' });
    }
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid or expired admin token' });
  }
};

const requireCustomer = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Please sign in to view your orders' });
    }
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Session expired. Please sign in again.' });
  }
};

const extractUserId = (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
      return decoded.id || null;
    }
  } catch (e) {}
  return null;
};

// POST /api/orders - Create Order with Place-Based Delivery Date & Express Option
router.post('/', async (req, res) => {
  try {
    const {
      customer,
      orderItems,
      paymentMethod,
      paymentResult,
      deliveryInstruction,
      gstinNumber,
      couponCode,
      deliverySpeed,
    } = req.body;

    if (!customer?.name || !customer?.phone || !customer?.address || !customer?.pincode) {
      return res.status(400).json({ message: 'Please provide complete delivery details and PIN code' });
    }

    if (!/^[1-9][0-9]{5}$/.test(customer.pincode.trim())) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit Indian PIN code' });
    }

    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    let calculatedItemsPrice = 0;
    const verifiedItems = [];

    for (const item of orderItems) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      let unitPrice = Number(item.price) || 0;
      let productName = item.name;
      let productImage = item.image || '';

      if (item.product && mongoose.Types.ObjectId.isValid(item.product)) {
        const dbProduct = await Product.findById(item.product);
        if (dbProduct) {
          productName = dbProduct.name;
          productImage = dbProduct.images?.[0] || productImage;
          const dbVariant = dbProduct.variants?.find((v) => v.weight === item.weight);
          if (dbVariant) {
            if (dbVariant.stock !== undefined && dbVariant.stock < qty) {
              return res.status(400).json({
                message:
                  dbVariant.stock === 0
                    ? `${dbProduct.name} (${item.weight}) is currently Out of Stock.`
                    : `Only ${dbVariant.stock} jar(s) of ${dbProduct.name} (${item.weight}) left in stock.`,
              });
            }
            unitPrice = dbVariant.price;
          }
        }
      }

      calculatedItemsPrice += unitPrice * qty;
      verifiedItems.push({
        name: productName,
        quantity: qty,
        price: unitPrice,
        weight: item.weight || '250g',
        image: productImage,
        product: item.product || null,
      });
    }

    let discountPrice = 0;
    let appliedCode = '';

    if (couponCode && couponCode.trim()) {
      const coupon = await Coupon.findOne({
        code: couponCode.toUpperCase().trim(),
        isActive: true,
      });

      if (coupon && calculatedItemsPrice >= coupon.minOrderAmount) {
        appliedCode = coupon.code;
        discountPrice =
          coupon.discountType === 'FLAT'
            ? coupon.discountValue
            : Math.round((calculatedItemsPrice * coupon.discountValue) / 100);
        discountPrice = Math.min(discountPrice, calculatedItemsPrice);
      }
    }

    const normalizedSpeed = deliverySpeed === 'EXPRESS' ? 'EXPRESS' : 'STANDARD';
    const {
      shippingPrice,
      expressFee,
      zone,
      estimatedDeliveryDate,
    } = calculateZoneShippingAndDate(customer.pincode, calculatedItemsPrice, normalizedSpeed);

    const handlingPrice = 12;
    const totalPrice = Math.max(
      0,
      calculatedItemsPrice - discountPrice + shippingPrice + expressFee + handlingPrice
    );

    const paymentStatus = paymentResult?.status === 'COMPLETED' ? 'PAID' : 'PENDING';
    const userId = extractUserId(req);

    const order = await Order.create({
      user: userId,
      customer: {
        name: customer.name.trim(),
        phone: customer.phone.trim(),
        address: customer.address.trim(),
        pincode: customer.pincode.trim(),
        cityState: (customer.cityState || '').trim(),
      },
      orderItems: verifiedItems,
      itemsPrice: calculatedItemsPrice,
      discountPrice,
      shippingPrice,
      shippingZone: zone,
      deliverySpeed: normalizedSpeed,
      expressFee,
      estimatedDeliveryDate,
      handlingPrice,
      totalPrice,
      paymentMethod: paymentMethod || 'Cash on Delivery (COD)',
      paymentStatus,
      paymentResult: paymentResult || {},
      deliveryInstruction: deliveryInstruction || 'door',
      gstinNumber: gstinNumber || '',
      couponCode: appliedCode,
      statusHistory: [{ status: 'Preparing Batch', timestamp: new Date() }],
    });

    for (const item of verifiedItems) {
      if (item.product && mongoose.Types.ObjectId.isValid(item.product)) {
        await Product.updateOne(
          { _id: item.product, 'variants.weight': item.weight },
          { $inc: { 'variants.$.stock': -item.quantity } }
        );
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('new-order', order);
      io.emit('stock-updated');
    }

    if (userId) {
      const orderUser = await User.findById(userId);
      if (orderUser?.email) {
        sendOrderEmail({
          to: orderUser.email,
          subject: `Order Confirmed #${order._id.toString().slice(-6).toUpperCase()} — Chicken Pickle Store 🌶️`,
          html: `
            <h2>Thank you for your order, ${order.customer.name}!</h2>
            <p>We have started preparing your fresh batch of homestyle chicken pickle.</p>
            <p><strong>Delivery Mode:</strong> ${normalizedSpeed === 'EXPRESS' ? 'Fast / Express Delivery ⚡' : 'Standard Delivery'}</p>
            <p><strong>Expected Delivery Date:</strong> ${estimatedDeliveryDate}</p>
            <p><strong>Order Total:</strong> ₹${order.totalPrice} (${order.paymentMethod})</p>
            <p><strong>Delivery Address:</strong> ${order.customer.address} - ${order.customer.pincode}</p>
          `,
        });
      }
    }

    res.status(201).json(order);
  } catch (error) {
    console.error('Create Order Error:', error);
    res.status(500).json({ message: error.message || 'Failed to place order' });
  }
});

// GET /api/orders/my-orders - Customer: Fetch logged-in user's orders WITH product images
router.get('/my-orders', requireCustomer, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const conditions = [{ user: req.user.id }];
    if (user?.phone) {
      conditions.push({ 'customer.phone': user.phone });
    }

    const orders = await Order.find({ $or: conditions })
      .populate('orderItems.product', 'images slug')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load your orders' });
  }
});

// GET /api/orders/invoice/:id - Fetch single order for GST Tax Invoice
router.get('/invoice/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid invoice order ID' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load invoice' });
  }
});

// PUT /api/orders/:id/cancel - Customer: Cancel order & restore variant stock
router.put('/:id/cancel', requireCustomer, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const user = await User.findById(req.user.id);
    const isOwner =
      (order.user && String(order.user) === String(req.user.id)) ||
      (user?.phone && order.customer?.phone === user.phone);

    if (!isOwner) {
      return res.status(403).json({ message: 'You are not authorized to cancel this order' });
    }

    if (order.status !== 'Preparing Batch') {
      return res.status(400).json({
        message: `Cannot cancel order because it is already "${order.status}".`,
      });
    }

    order.status = 'Cancelled';
    if (order.paymentStatus === 'PAID') {
      order.paymentStatus = 'REFUNDED';
    }
    order.statusHistory.push({ status: 'Cancelled', timestamp: new Date() });
    await order.save();

    for (const item of order.orderItems || []) {
      if (item.product && mongoose.Types.ObjectId.isValid(item.product)) {
        await Product.updateOne(
          { _id: item.product, 'variants.weight': item.weight },
          { $inc: { 'variants.$.stock': item.quantity } }
        );
      }
    }

    const populatedOrder = await Order.findById(order._id).populate(
      'orderItems.product',
      'images slug'
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('order-updated', populatedOrder || order);
      io.emit('stock-updated');
    }

    res.json({ message: 'Order cancelled and stock restored', order: populatedOrder || order });
  } catch (error) {
    res.status(500).json({ message: 'Failed to cancel order' });
  }
});

// GET /api/orders - Admin: Get all orders
router.get('/', requireAdmin, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('orderItems.product', 'images slug')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

// GET /api/orders/track/:identifier - Public: Track by phone or Order ID
router.get('/track/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;
    const query = mongoose.Types.ObjectId.isValid(identifier)
      ? { $or: [{ _id: identifier }, { 'customer.phone': identifier }] }
      : { 'customer.phone': identifier };

    const orders = await Order.find(query)
      .populate('orderItems.product', 'images slug')
      .sort({ createdAt: -1 });

    if (!orders || orders.length === 0) {
      return res.status(404).json({ message: 'No orders found for this phone number or order ID.' });
    }
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to track order' });
  }
});

// PUT /api/orders/:id/status - Admin: Update status, paymentStatus, delivery date, courier & tracking ID
router.put('/:id/status', requireAdmin, async (req, res) => {
  try {
    const {
      status,
      paymentStatus,
      courierPartner,
      trackingId,
      estimatedDeliveryDate,
    } = req.body;

    const existingOrder = await Order.findById(req.params.id);
    if (!existingOrder) return res.status(404).json({ message: 'Order not found' });

    let stockChanged = false;
    if (status === 'Cancelled' && existingOrder.status !== 'Cancelled') {
      for (const item of existingOrder.orderItems || []) {
        if (item.product && mongoose.Types.ObjectId.isValid(item.product)) {
          await Product.updateOne(
            { _id: item.product, 'variants.weight': item.weight },
            { $inc: { 'variants.$.stock': item.quantity } }
          );
          stockChanged = true;
        }
      }
    }

    if (status && status !== existingOrder.status) {
      existingOrder.status = status;
      existingOrder.statusHistory.push({ status, timestamp: new Date() });
    }
    if (paymentStatus) existingOrder.paymentStatus = paymentStatus;
    if (courierPartner !== undefined) existingOrder.courierPartner = courierPartner.trim();
    if (trackingId !== undefined) existingOrder.trackingId = trackingId.trim();
    if (estimatedDeliveryDate !== undefined) {
      existingOrder.estimatedDeliveryDate = estimatedDeliveryDate.trim();
    }

    const savedOrder = await existingOrder.save();
    const order = await Order.findById(savedOrder._id).populate(
      'orderItems.product',
      'images slug'
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('order-updated', order);
      if (stockChanged) io.emit('stock-updated');
    }

    if (order?.user && status) {
      const orderUser = await User.findById(order.user);
      if (orderUser?.email) {
        sendOrderEmail({
          to: orderUser.email,
          subject: `Order #${order._id.toString().slice(-6).toUpperCase()} is now ${order.status}`,
          html: `
            <h3>Hi ${order.customer.name},</h3>
            <p>Your Chicken Pickle Store order status has been updated to: <strong>${order.status}</strong>.</p>
            ${order.estimatedDeliveryDate ? `<p><strong>Expected Delivery Date:</strong> ${order.estimatedDeliveryDate}</p>` : ''}
            ${order.trackingId ? `<p><strong>Courier:</strong> ${order.courierPartner || 'Partner'} | <strong>Tracking ID:</strong> ${order.trackingId}</p>` : ''}
          `,
        });
      }
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update order' });
  }
});

module.exports = router;