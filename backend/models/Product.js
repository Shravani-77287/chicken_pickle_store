// backend/models/Product.js
const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    weight: { type: String, required: true, trim: true },
    originalPrice: { type: Number, required: true },
    price: { type: Number, required: true },
    stock: { type: Number, default: 25, min: 0 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      default: 'Non-Veg Pickles > Chicken Pickles',
      trim: true,
    },
    sku: {
      type: String,
      default: '',
      trim: true,
    },
    stockStatus: {
      type: String,
      default: 'In Stock (Fresh Batch Ready)',
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    keyHighlights: {
      type: [String],
      default: [
        '100% skinless boneless chicken cuts',
        'Groundnut oil base with traditional spice masala',
        'No artificial colors or preservatives',
        'Packed in leak-proof food-grade pouches/jars',
      ],
    },
    images: {
      type: [String],
      default: [],
    },
    spiceLevel: {
      type: String,
      default: 'Medium-Spicy',
      trim: true,
    },
    shelfLife: {
      type: String,
      default: '90 Days (3 Months) without artificial preservatives',
      trim: true,
    },
    storageInstructions: {
      type: String,
      default:
        'Keep oil layer submerged over the pieces; use a clean, dry spoon every time; store in a cool, dry place or refrigerate for longer freshness.',
      trim: true,
    },
    promotionalBanner: {
      type: String,
      default: '',
      trim: true,
    },
    deliveryNote: {
      type: String,
      default:
        'Dispatch within 1–2 business days; standard delivery in 2–5 business days (same/next-day local delivery option in Hyderabad).',
      trim: true,
    },
    ingredients: {
      type: String,
      default:
        'Skinless boneless chicken pieces, cold-pressed groundnut oil, sun-dried red chilli powder, fresh ginger-garlic paste, roasted spices, lemon juice, iodized salt.',
      trim: true,
    },
    nutritionalInfo: {
      type: String,
      default: 'Small-batch homemade preparation • Zero added artificial colors or synthetic preservatives',
      trim: true,
    },
    allergens: {
      type: String,
      default: 'Contains groundnut oil and spices. Prepared in a kitchen handling mustard and sesame.',
      trim: true,
    },
    fssaiNumber: {
      type: String,
      default: '23626000000000',
      trim: true,
    },
    batchCode: {
      type: String,
      default: 'BATCH-2026-A',
      trim: true,
    },
    mfgDate: {
      type: String,
      default: '',
    },
    expiryDate: {
      type: String,
      default: '',
    },
    variants: {
      type: [variantSchema],
      default: [],
    },
    rating: {
      type: Number,
      default: 4.8,
    },
    numReviews: {
      type: Number,
      default: 12,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);