// frontend/app/page.js
'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import API from '../lib/api';
import { getSocket } from '../lib/socket';
import { useCart } from '../context/CartContext';
import CartDrawer from '../components/CartDrawer';
import {
  ShoppingBag,
  Search,
  Heart,
  Flame,
  ShieldCheck,
  Truck,
  Award,
  Sparkles,
  User,
  LogOut,
  Package,
  MapPin,
  X,
  Mic,
  MicOff,
  RotateCcw,
  Mail,
  Phone,
} from 'lucide-react';

const SPICE_FILTERS = ['All', 'Mild', 'Medium', 'Spicy', 'Extra Fiery'];

export default function HomePage() {
  const { cartItems = [], addToCart, updateQuantity, setIsCartOpen } = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedWeights, setSelectedWeights] = useState({});

  // Search, Voice Search, Filter, Wishlist & Toggle States
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [selectedSpice, setSelectedSpice] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [wishlist, setWishlist] = useState([]);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);

  // Customer Auth & Profile Modal State
  const [customerUser, setCustomerUser] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const fetchProducts = async () => {
    try {
      const res = await API.get('/products');
      const list = Array.isArray(res.data) ? res.data : [];
      setProducts(list);

      setSelectedWeights((prev) => {
        const next = { ...prev };
        list.forEach((p) => {
          if (!next[p._id] && p.variants?.length > 0) {
            const firstInStock = p.variants.find(
              (v) => v.stock === undefined || v.stock > 0
            );
            next[p._id] = (firstInStock || p.variants[0]).weight;
          }
        });
        return next;
      });
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();

    try {
      const rawUser = localStorage.getItem('customer_user');
      if (rawUser) {
        setCustomerUser(JSON.parse(rawUser));
      } else if (localStorage.getItem('customer_token')) {
        API.get('/auth/me')
          .then((res) => {
            if (res.data) {
              setCustomerUser(res.data);
              localStorage.setItem('customer_user', JSON.stringify(res.data));
            }
          })
          .catch(() => {});
      }

      const savedWish = localStorage.getItem('pickle_wishlist');
      if (savedWish) {
        setWishlist(JSON.parse(savedWish));
      }
    } catch (e) {}

    // Live stock sync when an order is placed or cancelled
    const socket = getSocket();
    if (socket) {
      socket.on('stock-updated', fetchProducts);
      return () => {
        socket.off('stock-updated', fetchProducts);
      };
    }
  }, []);

  const handleLogoutCustomer = () => {
    localStorage.removeItem('customer_token');
    localStorage.removeItem('customer_user');
    setCustomerUser(null);
    setShowProfileModal(false);
  };

  const toggleWishlist = (productId) => {
    setWishlist((prev) => {
      const updated = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('pickle_wishlist', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  // Browser Voice Search (Indian English)
  const handleVoiceSearch = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Voice search is supported in Chrome, Edge, and Safari browsers.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      const spokenText = event.results?.[0]?.[0]?.transcript || '';
      if (spokenText) {
        setSearchQuery(spokenText.replace(/\.$/, '').trim());
      }
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognition.start();
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedSpice('All');
    setSortBy('featured');
    setOnlyWishlist(false);
    setInStockOnly(false);
  };

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = products.filter((product) => {
      if (query) {
        const matchesName = product.name?.toLowerCase().includes(query);
        const matchesDesc = product.description?.toLowerCase().includes(query);
        const matchesSpice = product.spiceLevel?.toLowerCase().includes(query);
        if (!matchesName && !matchesDesc && !matchesSpice) return false;
      }

      if (selectedSpice !== 'All') {
        if ((product.spiceLevel || 'Medium') !== selectedSpice) return false;
      }

      if (onlyWishlist && !wishlist.includes(product._id)) {
        return false;
      }

      if (inStockOnly) {
        const hasAvailableStock = (product.variants || []).some(
          (v) => v.stock === undefined || v.stock > 0
        );
        if (!hasAvailableStock) return false;
      }

      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort(
        (a, b) => (a.variants?.[0]?.price || 0) - (b.variants?.[0]?.price || 0)
      );
    }
    if (sortBy === 'price-desc') {
      return [...list].sort(
        (a, b) => (b.variants?.[0]?.price || 0) - (a.variants?.[0]?.price || 0)
      );
    }

    return list;
  }, [products, searchQuery, selectedSpice, sortBy, onlyWishlist, wishlist, inStockOnly]);

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedSpice !== 'All' ||
    sortBy !== 'featured' ||
    onlyWishlist ||
    inStockOnly;

  return (
    <div className="min-h-screen bg-amber-50 text-gray-900">
      {/* TOP NAVBAR */}
      <header className="bg-white/95 backdrop-blur-md border-b border-amber-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 bg-red-800 text-white rounded-2xl flex items-center justify-center font-black text-lg shadow-sm">
              🌶️
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg text-gray-900 leading-tight">
                Chicken Pickle Store
              </h1>
              <p className="text-[10px] font-bold text-red-800 tracking-wide uppercase">
                Authentic Homestyle • Small Batch
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/track"
              className="text-xs font-bold text-gray-700 bg-amber-100/70 hover:bg-amber-200/80 px-3.5 py-2 rounded-full transition inline-flex items-center gap-1.5"
            >
              <MapPin size={14} className="text-red-800" />
              <span>Track Order</span>
            </Link>

            {customerUser ? (
              <>
                <Link
                  href="/orders"
                  className="text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-full transition inline-flex items-center gap-1.5"
                >
                  <Package size={14} className="text-red-800" />
                  <span>My Orders</span>
                </Link>

                {/* Customer Profile Icon Button */}
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3 py-2 rounded-full transition inline-flex items-center gap-1.5"
                  title="View My Profile"
                >
                  <span className="w-5 h-5 rounded-full bg-red-800 text-white flex items-center justify-center">
                    <User size={12} />
                  </span>
                  <span>{customerUser.name ? customerUser.name.split(' ')[0] : 'Profile'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogoutCustomer}
                  className="text-xs font-bold text-red-800 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-full transition inline-flex items-center gap-1"
                  title="Logout"
                >
                  <LogOut size={13} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-full transition inline-flex items-center gap-1.5"
              >
                <User size={14} className="text-red-800" />
                <span>Login / Register</span>
              </Link>
            )}

            <Link
              href="/admin"
              className="text-xs font-bold text-gray-600 hover:text-red-800 px-2.5 py-2 rounded-full transition hidden md:inline-block"
            >
              Owner
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="bg-red-800 hover:bg-red-900 text-white text-xs font-black px-4 py-2.5 rounded-full transition shadow-sm inline-flex items-center gap-2"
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

      {/* HERO SECTION */}
      <section className="max-w-6xl mx-auto px-4 pt-6 pb-4">
        <div className="bg-gradient-to-r from-red-900 via-red-800 to-amber-900 text-white rounded-3xl p-6 sm:p-10 shadow-md relative overflow-hidden">
          <div className="max-w-2xl space-y-3 relative z-10">
            <span className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-300/30 text-amber-200 text-[11px] font-bold px-3 py-1 rounded-full">
              <Sparkles size={13} /> Freshly Cooked in Cold-Pressed Groundnut Oil
            </span>
            <h2 className="text-2xl sm:text-4xl font-black leading-tight">
              Fiery Andhra & Telangana Homestyle Chicken Pickles
            </h2>
            <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
              Zero artificial preservatives. Tender farm-fresh chicken slow-roasted with sun-dried
              Guntur chillies, aromatic spices, and sealed in hygienic glass jars.
            </p>

            <div className="flex flex-wrap gap-3 pt-2 text-[11px] font-bold text-amber-100">
              <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl">
                <ShieldCheck size={14} className="text-emerald-400" /> FSSAI Certified Kitchen
              </span>
              <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl">
                <Truck size={14} className="text-amber-300" /> Free Delivery Above ₹499
              </span>
              <span className="flex items-center gap-1.5 bg-black/25 px-3 py-1.5 rounded-xl">
                <Award size={14} className="text-amber-300" /> 4-Month Natural Shelf Life
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SEARCH, VOICE SEARCH, TOGGLE SWITCH & FILTERS */}
      <section className="max-w-6xl mx-auto px-4 py-4 space-y-3">
        <div className="bg-white p-4 rounded-3xl border border-amber-200 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input + Voice Search Microphone */}
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening... speak pickle name (e.g. Gongura, Boneless)...'
                    : 'Search pickles by name, spice, or tap mic to speak...'
                }
                className={`w-full pl-10 pr-20 py-2.5 bg-amber-50/50 border rounded-xl text-xs font-semibold text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-800 ${
                  isListening ? 'border-red-600 ring-2 ring-red-200' : 'border-amber-200'
                }`}
              />

              <div className="absolute right-2.5 top-1.5 flex items-center gap-1">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1.5 text-gray-400 hover:text-gray-700"
                    title="Clear Search"
                  >
                    <X size={14} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  title={isListening ? 'Stop Listening' : 'Search by Voice'}
                  className={`p-1.5 rounded-lg transition ${
                    isListening
                      ? 'bg-red-800 text-white animate-pulse'
                      : 'bg-amber-100 text-red-900 hover:bg-amber-200'
                  }`}
                >
                  {isListening ? <MicOff size={14} /> : <Mic size={14} />}
                </button>
              </div>
            </div>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2.5 bg-amber-50/50 border border-amber-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-800 cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          {/* Filter Pills + Working Toggle Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {SPICE_FILTERS.map((spice) => {
                const active = selectedSpice === spice;
                return (
                  <button
                    key={spice}
                    type="button"
                    onClick={() => setSelectedSpice(spice)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition border ${
                      active
                        ? 'bg-red-800 text-white border-red-800 shadow-sm'
                        : 'bg-amber-50/60 text-gray-700 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    {spice === 'All' ? 'All Varieties' : `🌶️ ${spice}`}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Working In-Stock Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={inStockOnly}
                onClick={() => setInStockOnly((prev) => !prev)}
                className={`inline-flex items-center gap-2 border px-3.5 py-1.5 rounded-full text-xs font-bold transition select-none cursor-pointer ${
                  inStockOnly
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-white border-amber-200 text-gray-800 hover:bg-amber-100/60'
                }`}
              >
                <span
                  className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-200 flex items-center ${
                    inStockOnly ? 'bg-emerald-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full bg-white shadow transform transition-transform duration-200 ${
                      inStockOnly ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>In Stock Only</span>
              </button>

              {/* Wishlist Filter Button */}
              <button
                type="button"
                onClick={() => setOnlyWishlist((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  onlyWishlist
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-white text-gray-700 border-amber-200 hover:bg-pink-50'
                }`}
              >
                <Heart
                  size={13}
                  className={onlyWishlist ? 'fill-white text-white' : 'text-pink-600'}
                />
                <span>Wishlist ({wishlist.length})</span>
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs font-bold text-red-800 hover:underline px-2 py-1"
                >
                  <RotateCcw size={12} />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT CATALOG GRID */}
      <main className="max-w-6xl mx-auto px-4 pb-16">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-3xl p-5 border border-amber-200 h-96 animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-amber-200 shadow-sm space-y-3">
            <p className="text-lg font-black text-gray-900">No matching pickles found</p>
            <p className="text-xs text-gray-500">
              Try clearing your search or turning off active filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="bg-red-800 text-white text-xs font-bold px-5 py-2.5 rounded-full hover:bg-red-900 transition"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const variants = product.variants || [];
              const activeWeight =
                selectedWeights[product._id] || variants[0]?.weight || '250g';
              const activeVariant =
                variants.find((v) => v.weight === activeWeight) || variants[0];

              const stockCount =
                activeVariant?.stock !== undefined ? activeVariant.stock : 25;
              const isOutOfStock = stockCount <= 0;

              const origPrice =
                activeVariant?.originalPrice || (activeVariant?.price || 0) + 50;
              const discountPct =
                origPrice > activeVariant?.price
                  ? Math.round(((origPrice - activeVariant.price) / origPrice) * 100)
                  : 0;

              const existingCartItem = cartItems.find(
                (item) =>
                  item._id === product._id &&
                  item.selectedVariant?.weight === activeVariant?.weight
              );

              const isWishlisted = wishlist.includes(product._id);

              return (
                <div
                  key={product._id}
                  className="bg-white rounded-3xl border border-amber-200 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Product Image & Badges */}
                    <div className="relative h-52 bg-amber-100 overflow-hidden group">
                      <Link href={`/product/${product.slug || product._id}`}>
                        <img
                          src={product.images?.[0]}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </Link>

                      <span className="absolute top-3 left-3 bg-white/95 text-red-900 text-[11px] font-black px-2.5 py-1 rounded-full shadow-sm inline-flex items-center gap-1">
                        <Flame size={12} className="text-red-700" />
                        {product.spiceLevel || 'Medium'}
                      </span>

                      {discountPct > 0 && (
                        <span className="absolute bottom-3 left-3 bg-emerald-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-sm">
                          {discountPct}% OFF
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleWishlist(product._id)}
                        className="absolute top-3 right-3 p-2 rounded-full bg-white/95 shadow-sm hover:scale-110 transition"
                        title={isWishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
                      >
                        <Heart
                          size={16}
                          className={
                            isWishlisted ? 'fill-pink-600 text-pink-600' : 'text-gray-500'
                          }
                        />
                      </button>
                    </div>

                    {/* Title, Description & Pack Weight Selector */}
                    <div className="p-5 space-y-3">
                      <div>
                        <Link href={`/product/${product.slug || product._id}`}>
                          <h3 className="font-black text-base text-gray-900 hover:text-red-800 transition">
                            {product.name}
                          </h3>
                        </Link>
                        <p className="text-xs text-gray-500 line-clamp-2 mt-1 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      {/* Pack Sizes (250g / 500g / 1kg) */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                          Select Jar Size
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {variants.map((v) => {
                            const isSelected = v.weight === activeVariant?.weight;
                            const vOut = v.stock !== undefined && v.stock <= 0;
                            return (
                              <button
                                key={v.weight}
                                type="button"
                                onClick={() =>
                                  setSelectedWeights((prev) => ({
                                    ...prev,
                                    [product._id]: v.weight,
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                                  isSelected
                                    ? 'bg-red-800 text-white border-red-800 shadow-sm'
                                    : vOut
                                    ? 'bg-gray-100 text-gray-400 border-gray-200 line-through'
                                    : 'bg-amber-50/60 text-gray-800 border-amber-200 hover:border-red-400'
                                }`}
                              >
                                {v.weight}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Price & Add to Cart Footer */}
                  <div className="px-5 pb-5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-gray-900">
                          ₹{activeVariant?.price || 0}
                        </span>
                        {origPrice > (activeVariant?.price || 0) && (
                          <span className="text-xs text-gray-400 line-through font-semibold">
                            ₹{origPrice}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold block ${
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
                          ? `Only ${stockCount} jars left!`
                          : 'Fresh Batch In Stock'}
                      </span>
                    </div>

                    {isOutOfStock ? (
                      <button
                        type="button"
                        disabled
                        className="bg-gray-200 text-gray-500 text-xs font-bold px-4 py-2.5 rounded-xl cursor-not-allowed"
                      >
                        Sold Out
                      </button>
                    ) : existingCartItem ? (
                      <div className="flex items-center gap-2.5 bg-red-800 text-white px-3 py-2 rounded-xl font-black text-xs shadow-sm">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              product._id,
                              activeVariant.weight,
                              existingCartItem.quantity - 1
                            )
                          }
                          className="px-1 hover:text-amber-200"
                        >
                          -
                        </button>
                        <span>{existingCartItem.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              product._id,
                              activeVariant.weight,
                              existingCartItem.quantity + 1
                            )
                          }
                          disabled={existingCartItem.quantity >= stockCount}
                          className="px-1 hover:text-amber-200 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(product, activeVariant)}
                        className="bg-red-800 hover:bg-red-900 text-white text-xs font-black px-4 py-2.5 rounded-xl transition shadow-sm"
                      >
                        + Add Jar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* CUSTOMER PROFILE MODAL */}
      {showProfileModal && customerUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl border border-amber-200 relative">
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="absolute right-4 top-4 p-1.5 text-gray-500 hover:text-gray-800 bg-amber-100 rounded-full"
            >
              <X size={16} />
            </button>

            <div className="text-center pt-2">
              <div className="w-16 h-16 bg-red-800 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 font-black text-2xl shadow-md">
                {customerUser.name ? customerUser.name.charAt(0).toUpperCase() : <User size={28} />}
              </div>
              <h3 className="text-lg font-black text-gray-900">{customerUser.name || 'Customer'}</h3>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-3 py-0.5 rounded-full inline-block mt-1">
                Verified Pickle Lover
              </span>
            </div>

            <div className="bg-amber-50/70 p-4 rounded-2xl space-y-2.5 text-xs border border-amber-200">
              <div className="flex items-center justify-between border-b border-amber-200/70 pb-2">
                <span className="text-gray-500 flex items-center gap-1.5">
                  <Mail size={13} className="text-red-800" /> Email:
                </span>
                <span className="font-bold text-gray-900">{customerUser.email || 'N/A'}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-gray-500 flex items-center gap-1.5">
                  <Phone size={13} className="text-red-800" /> Phone:
                </span>
                <span className="font-bold text-gray-900">{customerUser.phone || 'Not added'}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                href="/orders"
                onClick={() => setShowProfileModal(false)}
                className="bg-red-800 hover:bg-red-900 text-white text-xs font-bold py-2.5 rounded-xl text-center transition"
              >
                My Orders
              </Link>
              <button
                type="button"
                onClick={handleLogoutCustomer}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold py-2.5 rounded-xl transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <CartDrawer />
    </div>
  );
}