// backend/routes/productRoutes.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Product = require('../models/Product');

const JWT_SECRET = process.env.JWT_SECRET || 'chicken_pickle_secret_key_2026';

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

const normalizeHighlights = (input) => {
  if (Array.isArray(input)) {
    return input.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
  }
  return [];
};

const normalizeVariants = (variants) => {
  if (!Array.isArray(variants)) return [];
  return variants
    .filter((v) => v && v.weight && Number(v.price) > 0)
    .map((v) => {
      const offer = Number(v.price);
      const mrp = Number(v.originalPrice) >= offer ? Number(v.originalPrice) : offer;
      return {
        weight: String(v.weight).trim(),
        originalPrice: mrp,
        price: offer,
        stock: v.stock !== undefined ? Math.max(0, Number(v.stock)) : 25,
      };
    });
};

// GET /api/products - Fetch all pickle varieties
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load products' });
  }
});

// GET /api/products/:slug - Fetch single pickle by slug or ObjectId
router.get('/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const query = mongoose.Types.ObjectId.isValid(slug)
      ? { $or: [{ slug }, { _id: slug }] }
      : { slug };

    const product = await Product.findOne(query);
    if (!product) {
      return res.status(404).json({ message: 'Pickle product not found' });
    }
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load product details' });
  }
});

// POST /api/products - Admin: Create new pickle listing with custom offers & tiers
router.post('/', requireAdmin, async (req, res) => {
  try {
    const {
      name,
      slug,
      category,
      sku,
      stockStatus,
      description,
      keyHighlights,
      image,
      images,
      spiceLevel,
      shelfLife,
      storageInstructions,
      promotionalBanner,
      deliveryNote,
      ingredients,
      batchCode,
      mfgDate,
      expiryDate,
      variants,
    } = req.body;

    if (!name || !description) {
      return res.status(400).json({ message: 'Product Title and Description are required' });
    }

    const parsedVariants = normalizeVariants(variants);
    if (parsedVariants.length === 0) {
      return res.status(400).json({ message: 'Add at least one pack size with valid pricing' });
    }

    const imageList =
      Array.isArray(images) && images.length > 0
        ? images.filter(Boolean)
        : image
        ? [image.trim()]
        : [];

    if (imageList.length === 0) {
      return res.status(400).json({ message: 'Please provide a product image' });
    }

    const finalSlug =
      (slug && slug.trim()) ||
      `${name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')}-${Date.now()}`;

    const product = await Product.create({
      name: name.trim(),
      slug: finalSlug,
      category: category?.trim() || 'Non-Veg Pickles > Chicken Pickles',
      sku: sku?.trim() || '',
      stockStatus: stockStatus?.trim() || 'In Stock (Fresh Batch Ready)',
      description: description.trim(),
      keyHighlights: normalizeHighlights(keyHighlights),
      images: imageList,
      spiceLevel: spiceLevel?.trim() || 'Medium-Spicy',
      shelfLife: shelfLife?.trim() || '90 Days (3 Months) without artificial preservatives',
      storageInstructions:
        storageInstructions?.trim() ||
        'Keep oil layer submerged over the pieces; use a clean, dry spoon every time; store in a cool, dry place or refrigerate for longer freshness.',
      promotionalBanner: promotionalBanner?.trim() || '',
      deliveryNote:
        deliveryNote?.trim() ||
        'Dispatch within 1–2 business days; standard delivery in 2–5 business days (same/next-day local delivery option in Hyderabad).',
      ...(ingredients && { ingredients: ingredients.trim() }),
      batchCode: batchCode?.trim() || 'BATCH-2026-A',
      mfgDate: mfgDate || '',
      expiryDate: expiryDate || '',
      variants: parsedVariants,
    });

    const io = req.app.get('io');
    if (io) io.emit('stock-updated');

    res.status(201).json(product);
  } catch (error) {
    console.error('Create Product Error:', error);
    res.status(500).json({ message: error.message || 'Failed to add product' });
  }
});

// PUT /api/products/:id - Admin: Update product listing, pricing, offers & stock
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const {
      name,
      category,
      sku,
      stockStatus,
      description,
      keyHighlights,
      image,
      images,
      spiceLevel,
      shelfLife,
      storageInstructions,
      promotionalBanner,
      deliveryNote,
      ingredients,
      batchCode,
      mfgDate,
      expiryDate,
      variants,
    } = req.body;

    if (name !== undefined) existing.name = name.trim();
    if (category !== undefined) existing.category = category.trim();
    if (sku !== undefined) existing.sku = sku.trim();
    if (stockStatus !== undefined) existing.stockStatus = stockStatus.trim();
    if (description !== undefined) existing.description = description.trim();
    if (keyHighlights !== undefined) existing.keyHighlights = normalizeHighlights(keyHighlights);
    if (spiceLevel !== undefined) existing.spiceLevel = spiceLevel.trim();
    if (shelfLife !== undefined) existing.shelfLife = shelfLife.trim();
    if (storageInstructions !== undefined) existing.storageInstructions = storageInstructions.trim();
    if (promotionalBanner !== undefined) existing.promotionalBanner = promotionalBanner.trim();
    if (deliveryNote !== undefined) existing.deliveryNote = deliveryNote.trim();
    if (ingredients !== undefined) existing.ingredients = ingredients.trim();
    if (batchCode !== undefined) existing.batchCode = batchCode.trim();
    if (mfgDate !== undefined) existing.mfgDate = mfgDate;
    if (expiryDate !== undefined) existing.expiryDate = expiryDate;

    if (Array.isArray(images) && images.length > 0) {
      existing.images = images.filter(Boolean);
    } else if (image) {
      existing.images = [image.trim()];
    }

    if (variants !== undefined) {
      const parsedVariants = normalizeVariants(variants);
      if (parsedVariants.length > 0) {
        existing.variants = parsedVariants;
      }
    }

    const updated = await existing.save();

    const io = req.app.get('io');
    if (io) io.emit('stock-updated');

    res.json(updated);
  } catch (error) {
    console.error('Update Product Error:', error);
    res.status(500).json({ message: error.message || 'Failed to update product' });
  }
});

// DELETE /api/products/:id - Admin: Delete product
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const io = req.app.get('io');
    if (io) io.emit('stock-updated');

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete product' });
  }
});

module.exports = router;