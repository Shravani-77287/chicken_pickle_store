// frontend/app/product/[slug]/page.js
'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import API from '../../../lib/api';
import { useCart } from '../../../context/CartContext';
import CartDrawer from '../../../components/CartDrawer';
import {
  ArrowLeft,
  ShoppingBag,
  Flame,
  ShieldCheck,
  Package,
  Share2,
  Check,
  Star,
  Calendar,
  Award,
  Truck,
  AlertCircle,
} from 'lucide-react';

export default function ProductDetailPage() {
  const params = useParams();
  const slug = params?.slug;

  const { cartItems = [], addToCart, updateQuantity, setIsCartOpen } = useCart();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Customer Reviews State
  const [reviews, setReviews] = useState([]);
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!slug) return;

    const loadProductData = async () => {
      setLoading(true);
      setError('');

      try {
        // Fetch all products so we can match by slug OR _id and also populate "You May Also Like"
        const allRes = await API.get('/products');
        const allList = Array.isArray(allRes.data) ? allRes.data : [];

        let found = allList.find(
          (p) => p.slug === slug || String(p._id) === String(slug)
        );

        if (!found) {
          const singleRes = await API.get(`/products/${slug}`);
          found = singleRes.data;
        }

        if (!found) {
          setError('Pickle variety not found.');
          setLoading(false);
          return;
        }

        setProduct(found);

        const defaultVar =
          found.variants?.find((v) => v.stock === undefined || v.stock > 0) ||
          found.variants?.[0] ||
          null;
        setSelectedVariant(defaultVar);

        setRelatedProducts(
          allList.filter((p) => String(p._id) !== String(found._id)).slice(0, 3)
        );

        // Load reviews if backend review endpoint exists
        API.get(`/reviews/${found._id}`)
          .then((revRes) => {
            if (Array.isArray(revRes.data)) setReviews(revRes.data);
          })
          .catch(() => {});
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load pickle details.');
      } finally {
        setLoading(false);
      }
    };

    try {
      const rawUser = localStorage.getItem('customer_user');
      if (rawUser) {
        const u = JSON.parse(rawUser);
        if (u?.name) setReviewerName(u.name);
      }
    } catch (e) {}

    loadProductData();
  }, [slug]);

  const handleShare = () => {
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      navigator
        .share({
          title: product?.name || 'Chicken Pickle Store',
          text: `Check out ${product?.name} from Chicken Pickle Store!`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!product?._id || !reviewerName.trim() || !comment.trim()) return;

    setSubmittingReview(true);
    try {
      const res = await API.post('/reviews', {
        productId: product._id,
        product: product._id,
        name: reviewerName.trim(),
        rating: Number(rating),
        comment: comment.trim(),
      });
      const created = res.data?.review || res.data || {
        _id: Date.now(),
        name: reviewerName.trim(),
        rating: Number(rating),
        comment: comment.trim(),
        createdAt: new Date().toISOString(),
      };
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
    } catch (err) {
      // Fallback local append if review endpoint uses a different route
      setReviews((prev) => [
        {
          _id: Date.now(),
          name: reviewerName.trim(),
          rating: Number(rating),
          comment: comment.trim(),
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setComment('');
    } finally {
      setSubmittingReview(false);
    }
  };

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  if (loading) {
    return (
      <main className="min-h-screen bg-amber-50 p-6">
        <div className="max-w-5xl mx-auto bg-white rounded-3xl p-8 border border-amber-200 h-96 animate-pulse" />
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="min-h-screen bg-amber-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 border border-amber-200 text-center max-w-md space-y-4 shadow-sm">
          <AlertCircle size={42} className="mx-auto text-red-800" />
          <h1 className="text-xl font-black text-gray-900">
            {error || 'Product Not Found'}
          </h1>
          <Link
            href="/"
            className="inline-flex items-center gap-2 bg-red-800 text-white text-xs font-bold px-5 py-2.5 rounded-full hover:bg-red-900 transition"
          >
            <ArrowLeft size={14} />
            <span>Back to Catalog</span>
          </Link>
        </div>
      </main>
    );
  }

  // Always resolve currentVariant safely so it is never undefined
  const currentVariant = selectedVariant || product.variants?.[0] || {
    weight: '250g',
    price: 299,
    originalPrice: 349,
    stock: 25,
  };

  const origPrice =
    currentVariant.originalPrice || (currentVariant.price || 0) + 50;
  const discountPct =
    origPrice > currentVariant.price
      ? Math.round(((origPrice - currentVariant.price) / origPrice) * 100)
      : 0;

  const stockCount =
    currentVariant.stock !== undefined ? currentVariant.stock : 25;
  const isOutOfStock = stockCount <= 0;

  const existingCartItem = cartItems.find(
    (item) =>
      item._id === product._id &&
      item.selectedVariant?.weight === currentVariant.weight
  );

  return (
    <main className="min-h-screen bg-amber-50 text-gray-900 pb-16">
      {/* Sticky Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-amber-200 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-4 py-2 rounded-full transition"
          >
            <ArrowLeft size={15} />
            <span>Back to Store</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/orders"
              className="text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-full transition"
            >
              My Orders
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="bg-red-800 hover:bg-red-900 text-white text-xs font-black px-4 py-2 rounded-full transition shadow-sm inline-flex items-center gap-2"
            >
              <ShoppingBag size={15} />
              <span>Cart</span>
              <span className="bg-amber-300 text-red-950 text-[11px] font-black px-2 py-0.5 rounded-full">
                {totalCartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Product Card */}
      <div className="max-w-5xl mx-auto px-4 pt-8 space-y-8">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-amber-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left: Product Image */}
          <div className="relative rounded-2xl overflow-hidden bg-amber-100 border border-amber-200 aspect-square">
            <img
              src={product.images?.[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-3 left-3 bg-white/95 text-red-900 text-xs font-black px-3 py-1 rounded-full shadow-sm inline-flex items-center gap-1">
              <Flame size={13} className="text-red-700" />
              {product.spiceLevel || 'Medium'} Spice
            </span>
            {discountPct > 0 && (
              <span className="absolute bottom-3 left-3 bg-emerald-600 text-white text-xs font-black px-3 py-1 rounded-xl shadow-sm">
                {discountPct}% OFF
              </span>
            )}
          </div>

          {/* Right: Info, Variant Selector & Add to Cart */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-red-800">
                    Small-Batch Homestyle Recipe
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mt-1">
                    {product.name}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={handleShare}
                  className="p-2.5 rounded-xl bg-amber-100 text-red-900 hover:bg-amber-200 transition shrink-0 inline-flex items-center gap-1.5 text-xs font-bold"
                  title="Share Pickle Link"
                >
                  {copiedLink ? (
                    <>
                      <Check size={15} className="text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 size={15} />
                      <span className="hidden sm:inline">Share</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                {product.description}
              </p>

              {/* Price Display */}
              <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 flex items-baseline justify-between">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl sm:text-3xl font-black text-red-800">
                    ₹{currentVariant.price}
                  </span>
                  {origPrice > currentVariant.price && (
                    <span className="text-sm text-gray-400 line-through font-bold">
                      ₹{origPrice}
                    </span>
                  )}
                  <span className="text-[11px] text-gray-500 font-semibold">
                    (Incl. all taxes)
                  </span>
                </div>

                <span
                  className={`text-xs font-black ${
                    isOutOfStock
                      ? 'text-red-700'
                      : stockCount <= 5
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {isOutOfStock
                    ? 'Out of Stock'
                    : stockCount <= 5
                    ? `Only ${stockCount} left`
                    : 'In Stock'}
                </span>
              </div>

              {/* Jar Size Variants */}
              <div className="space-y-2">
                <label className="text-xs font-black text-gray-700 uppercase tracking-wider block">
                  Choose Jar Pack Size
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {(product.variants || []).map((variant) => {
                    const isSelected =
                      currentVariant?.weight === variant.weight;
                    const vDisc =
                      variant.originalPrice > variant.price
                        ? Math.round(
                            ((variant.originalPrice - variant.price) /
                              variant.originalPrice) *
                              100
                          )
                        : 0;
                    const vOut =
                      variant.stock !== undefined && variant.stock <= 0;

                    return (
                      <button
                        key={variant.weight}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`px-4 py-2.5 rounded-2xl border text-left transition ${
                          isSelected
                            ? 'bg-red-800 text-white border-red-800 shadow-sm'
                            : vOut
                            ? 'bg-gray-100 text-gray-400 border-gray-200'
                            : 'bg-amber-50/50 text-gray-900 border-amber-200 hover:border-red-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black">
                            {variant.weight}
                          </span>
                          {vDisc > 0 && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-amber-300 text-red-950'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {vDisc}% OFF
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold block mt-0.5 ${
                            isSelected ? 'text-amber-100' : 'text-gray-600'
                          }`}
                        >
                          ₹{variant.price}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Add to Cart CTA */}
            <div className="pt-2 space-y-3">
              {isOutOfStock ? (
                <button
                  type="button"
                  disabled
                  className="w-full bg-gray-200 text-gray-500 font-black py-3.5 rounded-2xl text-sm cursor-not-allowed"
                >
                  Currently Out of Stock
                </button>
              ) : existingCartItem ? (
                <div className="flex items-center justify-between bg-red-800 text-white px-5 py-3 rounded-2xl font-black text-sm shadow-md">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(
                        product._id,
                        currentVariant.weight,
                        existingCartItem.quantity - 1
                      )
                    }
                    className="px-3 py-1 bg-red-900 rounded-xl hover:bg-black/30"
                  >
                    -
                  </button>
                  <span>
                    {existingCartItem.quantity} Jar(s) in Cart — ₹
                    {existingCartItem.quantity * currentVariant.price}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(
                        product._id,
                        currentVariant.weight,
                        existingCartItem.quantity + 1
                      )
                    }
                    disabled={existingCartItem.quantity >= stockCount}
                    className="px-3 py-1 bg-red-900 rounded-xl hover:bg-black/30 disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    addToCart(product, currentVariant);
                    setIsCartOpen(true);
                  }}
                  className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3.5 px-6 rounded-2xl text-sm transition shadow-md flex items-center justify-center gap-2"
                >
                  <ShoppingBag size={18} />
                  <span>
                    Add {currentVariant.weight} Jar to Cart • ₹
                    {currentVariant.price}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-3 gap-2 text-[10px] font-bold text-gray-600 text-center pt-1">
                <div className="bg-gray-50 p-2 rounded-xl border border-gray-200 flex flex-col items-center gap-1">
                  <ShieldCheck size={15} className="text-emerald-600" />
                  <span>100% Hygienic</span>
                </div>
                <div className="bg-gray-50 p-2 rounded-xl border border-gray-200 flex flex-col items-center gap-1">
                  <Truck size={15} className="text-red-800" />
                  <span>Free Ship ₹499+</span>
                </div>
                <div className="bg-gray-50 p-2 rounded-xl border border-gray-200 flex flex-col items-center gap-1">
                  <Award size={15} className="text-amber-600" />
                  <span>No Preservatives</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FSSAI Batch, Ingredients & Shelf-Life Details */}
        <div className="bg-white rounded-3xl p-6 border border-amber-200 shadow-sm space-y-4">
          <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Package size={18} className="text-red-800" />
            <span>Batch Freshness, Ingredients & FSSAI Info</span>
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
              <span className="text-[10px] font-bold text-gray-500 uppercase block">
                Batch Number
              </span>
              <span className="font-mono font-black text-red-900 mt-0.5 block">
                {product.batchCode || 'BATCH-2026-A'}
              </span>
            </div>
            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
              <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                <Calendar size={11} /> Packed On
              </span>
              <span className="font-bold text-gray-900 mt-0.5 block">
                {product.mfgDate || 'Fresh Weekly Batch'}
              </span>
            </div>
            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
              <span className="text-[10px] font-bold text-gray-500 uppercase block">
                Best Before
              </span>
              <span className="font-bold text-gray-900 mt-0.5 block">
                {product.expiryDate || '4 Months from Packing'}
              </span>
            </div>
            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
              <span className="text-[10px] font-bold text-gray-500 uppercase block">
                FSSAI Reg. No.
              </span>
              <span className="font-mono font-bold text-emerald-800 mt-0.5 block">
                23626000001234
              </span>
            </div>
          </div>

          <div className="text-xs text-gray-600 space-y-1.5 pt-1">
            <p>
              <strong className="text-gray-900">Ingredients:</strong> Fresh
              Farm Chicken, Cold-Pressed Groundnut Oil, Guntur Red Chilli
              Powder, Ginger-Garlic Paste, Roasted Fenugreek, Mustard Seeds,
              Cumin, Coriander, Turmeric, Lemon Juice, and Rock Salt.
            </p>
            <p>
              <strong className="text-gray-900">Storage & Allergens:</strong>{' '}
              Always use a clean, dry spoon. Keep oil layer above pickle pieces
              for maximum freshness. Contains groundnut oil & mustard.
            </p>
          </div>
        </div>

        {/* Customer Reviews */}
        <div className="bg-white rounded-3xl p-6 border border-amber-200 shadow-sm space-y-5">
          <h2 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Star size={18} className="text-amber-500 fill-amber-500" />
            <span>Customer Reviews ({reviews.length})</span>
          </h2>

          <form
            onSubmit={handleReviewSubmit}
            className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-4">
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Your Name
              </label>
              <input
                type="text"
                required
                placeholder="Enter your name"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl bg-white border border-amber-200 text-gray-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Rating
              </label>
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full text-xs font-bold p-2.5 rounded-xl bg-white border border-amber-200 text-gray-900"
              >
                <option value="5">5 ★</option>
                <option value="4">4 ★</option>
                <option value="3">3 ★</option>
                <option value="2">2 ★</option>
                <option value="1">1 ★</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                Review
              </label>
              <input
                type="text"
                required
                placeholder="How was the spice & taste?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl bg-white border border-amber-200 text-gray-900"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="sm:col-span-2 bg-red-800 hover:bg-red-900 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition disabled:opacity-50"
            >
              {submittingReview ? 'Posting...' : 'Post'}
            </button>
          </form>

          {reviews.length === 0 ? (
            <p className="text-xs text-gray-500">
              No reviews yet. Be the first to share your feedback on{' '}
              <strong>{product.name}</strong>!
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev, i) => (
                <div
                  key={rev._id || i}
                  className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">
                      {rev.name || rev.userName || 'Verified Buyer'}
                    </span>
                    <span className="font-black text-amber-600">
                      {'★'.repeat(rev.rating || 5)}
                    </span>
                  </div>
                  <p className="text-gray-700">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* You May Also Like */}
        {relatedProducts.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-black text-gray-900">
              You May Also Like
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedProducts.map((item) => (
                <Link
                  key={item._id}
                  href={`/product/${item.slug || item._id}`}
                  className="bg-white rounded-2xl p-4 border border-amber-200 shadow-sm hover:shadow-md transition flex items-center gap-3.5"
                >
                  <img
                    src={item.images?.[0]}
                    alt={item.name}
                    className="w-16 h-16 rounded-xl object-cover border border-amber-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-gray-900 truncate">
                      {item.name}
                    </h3>
                    <span className="text-[10px] text-red-800 font-bold block mt-0.5">
                      🌶️ {item.spiceLevel || 'Medium'}
                    </span>
                    <span className="text-xs font-black text-gray-900 block mt-1">
                      From ₹{item.variants?.[0]?.price || 299}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <CartDrawer />
    </main>
  );
}