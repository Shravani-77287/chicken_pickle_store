// frontend/app/admin/page.js
'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import API from '../../lib/api';
import { getSocket } from '../../lib/socket';
import {
  ArrowLeft,
  CheckCircle,
  Phone,
  MapPin,
  RefreshCw,
  AlertTriangle,
  LogOut,
  Package,
  Truck,
  Flame,
  Boxes,
  Plus,
  Trash2,
  Mail,
  Shield,
  Tag,
  X,
  Edit2,
  IndianRupee,
  Search,
  Download,
  Upload,
  FileText,
  Volume2,
  Sparkles,
} from 'lucide-react';

const getDefaultBatchDates = () => {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const expObj = new Date(now);
  expObj.setMonth(expObj.getMonth() + 3);
  const expiry = expObj.toISOString().slice(0, 10);
  const batch = `BATCH-${today.slice(0, 7).replace('-', '')}-A`;
  return { today, expiry, batch };
};

const DEFAULT_VARIANTS = [
  { weight: '250g (Trial Pack)', originalPrice: 499, price: 399, stock: 40 },
  { weight: '500g (Family Pack)', originalPrice: 899, price: 699, stock: 50 },
  { weight: '1kg (Value Pack)', originalPrice: 1699, price: 1349, stock: 25 },
];

const DEFAULT_HIGHLIGHTS_TEXT = [
  '100% skinless boneless chicken cuts',
  'Groundnut oil base with traditional spice masala',
  'No artificial colors or preservatives',
  'Packed in leak-proof food-grade pouches/jars',
].join('\n');

const calcDiscountPercent = (mrp, offer) => {
  const m = Number(mrp) || 0;
  const o = Number(offer) || 0;
  if (m <= 0 || o <= 0 || o >= m) return 0;
  return Math.round(((m - o) / m) * 100);
};

// Uploads to Cloudinary if env vars exist, otherwise compresses locally to JPEG data URL
const processProductImage = async (file) => {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (cloudName && uploadPreset) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (data.secure_url) return data.secure_url;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Web Audio two-tone notification chime for incoming live orders
const playOrderChime = () => {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.18, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.46);
    });
  } catch (e) {}
};

export default function AdminDashboard() {
  const defaults = getDefaultBatchDates();

  const [activeView, setActiveView] = useState('orders');
  const [adminProfile, setAdminProfile] = useState(null);
  const [showAdminProfileModal, setShowAdminProfileModal] = useState(false);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeOrderTab, setActiveOrderTab] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [savingTrackingId, setSavingTrackingId] = useState(null);

  // Real-Time Live Order Alert & Sound Chime State
  const [liveOrderAlert, setLiveOrderAlert] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Add Product State (Full Owner Listing Fields)
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Non-Veg Pickles > Chicken Pickles');
  const [newProductSku, setNewProductSku] = useState('NVP-CHK-BNL-001');
  const [newStockStatus, setNewStockStatus] = useState('In Stock (Fresh Batch Ready)');
  const [newProductSpice, setNewProductSpice] = useState('Medium-Spicy (Customizable on request)');
  const [newShelfLife, setNewShelfLife] = useState('90 Days (3 Months) without artificial preservatives');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newHighlightsText, setNewHighlightsText] = useState(DEFAULT_HIGHLIGHTS_TEXT);
  const [newStorageCare, setNewStorageCare] = useState(
    'Keep oil layer submerged over the pieces; use a clean, dry spoon every time; store in a cool, dry place or refrigerate for longer freshness.'
  );
  const [newPromoBanner, setNewPromoBanner] = useState(
    'Festive Batch Offer: Flat 20%+ OFF on all pack sizes + Free Delivery on orders above ₹999.'
  );
  const [newDeliveryNote, setNewDeliveryNote] = useState(
    'Dispatch within 1–2 business days; standard delivery in 2–5 business days (same/next-day local delivery option if serving Hyderabad/nearby areas).'
  );
  const [newProductImage, setNewProductImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newBatchCode, setNewBatchCode] = useState(defaults.batch);
  const [newMfgDate, setNewMfgDate] = useState(defaults.today);
  const [newExpiryDate, setNewExpiryDate] = useState(defaults.expiry);
  const [newVariants, setNewVariants] = useState(DEFAULT_VARIANTS);

  // Edit Product State
  const [editingProduct, setEditingProduct] = useState(null);

  // Add Coupon State
  const [showAddCouponModal, setShowAddCouponModal] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [discountType, setDiscountType] = useState('FLAT');
  const [discountValue, setDiscountValue] = useState('50');
  const [minOrderAmount, setMinOrderAmount] = useState('299');

  const router = useRouter();

  const fetchDashboardData = async () => {
    setLoading(true);
    setErrorMessage('');

    const token = localStorage.getItem('pickle_token');
    if (!token) {
      router.push('/admin/login');
      return;
    }

    try {
      const [ordersRes, productsRes, couponsRes, profileRes] = await Promise.all([
        API.get('/orders'),
        API.get('/products'),
        API.get('/coupons').catch(() => ({ data: [] })),
        API.get('/auth/me').catch(() => ({ data: null })),
      ]);

      setOrders(ordersRes.data);
      setProducts(productsRes.data);
      setCoupons(couponsRes.data);

      const drafts = {};
      ordersRes.data.forEach((o) => {
        drafts[o._id] = {
          courierPartner: o.courierPartner || '',
          trackingId: o.trackingId || '',
        };
      });
      setTrackingDrafts(drafts);

      if (profileRes.data) {
        setAdminProfile(profileRes.data);
      }
    } catch (error) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        localStorage.removeItem('pickle_token');
        router.push('/admin/login');
      } else {
        setErrorMessage(error.response?.data?.message || 'Failed to sync dashboard data');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Real-Time Socket.io Listener for New Orders & Status Updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewOrder = (incomingOrder) => {
      setOrders((prev) => {
        if (prev.some((o) => o._id === incomingOrder._id)) return prev;
        return [incomingOrder, ...prev];
      });
      setTrackingDrafts((prev) => ({
        ...prev,
        [incomingOrder._id]: {
          courierPartner: incomingOrder.courierPartner || '',
          trackingId: incomingOrder.trackingId || '',
        },
      }));
      setLiveOrderAlert(incomingOrder);
      if (soundEnabled) {
        playOrderChime();
      }
      API.get('/products')
        .then((res) => setProducts(res.data))
        .catch(() => {});
    };

    const handleOrderUpdated = (updatedOrder) => {
      setOrders((prev) =>
        prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
      );
    };

    socket.on('new-order', handleNewOrder);
    socket.on('order-updated', handleOrderUpdated);

    return () => {
      socket.off('new-order', handleNewOrder);
      socket.off('order-updated', handleOrderUpdated);
    };
  }, [soundEnabled]);

  const handleLogout = () => {
    localStorage.removeItem('pickle_token');
    router.push('/admin/login');
  };

  const handleStatusChange = async (orderId, newStatus) => {
    const draft = trackingDrafts[orderId] || {};
    try {
      await API.put(`/orders/${orderId}/status`, {
        status: newStatus,
        ...(draft.courierPartner !== undefined && { courierPartner: draft.courierPartner }),
        ...(draft.trackingId !== undefined && { trackingId: draft.trackingId }),
      });
      fetchDashboardData();
    } catch (error) {
      alert('Failed to update order status');
    }
  };

  const handlePaymentStatusChange = async (orderId, newPaymentStatus) => {
    try {
      await API.put(`/orders/${orderId}/status`, { paymentStatus: newPaymentStatus });
      fetchDashboardData();
    } catch (error) {
      alert('Failed to update payment status');
    }
  };

  const handleTrackingInput = (orderId, field, value) => {
    setTrackingDrafts((prev) => ({
      ...prev,
      [orderId]: {
        ...(prev[orderId] || { courierPartner: '', trackingId: '' }),
        [field]: value,
      },
    }));
  };

  const handleSaveTracking = async (orderId) => {
    const draft = trackingDrafts[orderId] || { courierPartner: '', trackingId: '' };
    setSavingTrackingId(orderId);
    try {
      await API.put(`/orders/${orderId}/status`, {
        courierPartner: draft.courierPartner,
        trackingId: draft.trackingId,
      });
      await fetchDashboardData();
    } catch (error) {
      alert('Failed to save tracking details');
    } finally {
      setSavingTrackingId(null);
    }
  };

  const handleFileSelect = async (e, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const imageUrl = await processProductImage(file);
      if (isEdit && editingProduct) {
        setEditingProduct((prev) => ({ ...prev, image: imageUrl }));
      } else {
        setNewProductImage(imageUrl);
      }
    } catch (err) {
      alert('Failed to process selected image');
    } finally {
      setUploadingImage(false);
    }
  };

  const updateNewVariant = (index, field, value) => {
    setNewVariants((prev) =>
      prev.map((v, idx) => (idx === index ? { ...v, [field]: value } : v))
    );
  };

  const fillSampleAndhraListing = () => {
    setNewProductName('Authentic Andhra Boneless Chicken Pickle (Homemade Kodi Pachadi)');
    setNewProductCategory('Non-Veg Pickles > Chicken Pickles');
    setNewProductSku('NVP-CHK-BNL-001');
    setNewStockStatus('In Stock (Fresh Batch Ready)');
    setNewProductSpice('Medium-Spicy (Customizable on request)');
    setNewShelfLife('90 Days (3 Months) without artificial preservatives');
    setNewProductDesc(
      'Slow-cooked in small homemade batches using tender, skinless boneless chicken pieces, cold-pressed groundnut oil, sun-dried red chilli powder, fresh ginger-garlic paste, aromatic roasted spices, and tangy lemon juice. Every bite is rich, fiery, and packed with traditional Andhra flavor—perfect paired with hot steamed rice and ghee, chapati, dosa, or paratha. Prepared hygienically with zero added artificial colors or synthetic preservatives.'
    );
    setNewHighlightsText(DEFAULT_HIGHLIGHTS_TEXT);
    setNewStorageCare(
      'Keep oil layer submerged over the pieces; use a clean, dry spoon every time; store in a cool, dry place or refrigerate for longer freshness.'
    );
    setNewPromoBanner(
      'Festive Batch Offer: Flat 20%+ OFF on all pack sizes + Free Delivery on orders above ₹999.'
    );
    setNewDeliveryNote(
      'Dispatch within 1–2 business days; standard delivery in 2–5 business days (same/next-day local delivery option if serving Hyderabad/nearby areas).'
    );
    setNewVariants([
      { weight: '250g (Trial Pack)', originalPrice: 499, price: 399, stock: 40 },
      { weight: '500g (Family Pack)', originalPrice: 899, price: 699, stock: 50 },
      { weight: '1kg (Value Pack)', originalPrice: 1699, price: 1349, stock: 25 },
    ]);
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!newProductImage) {
      alert('Please upload a product photo or enter an image URL');
      return;
    }

    const generatedSlug =
      newProductName
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '') +
      '-' +
      Date.now();

    try {
      const payload = {
        name: newProductName,
        slug: generatedSlug,
        category: newProductCategory,
        sku: newProductSku,
        stockStatus: newStockStatus,
        description: newProductDesc,
        keyHighlights: newHighlightsText,
        image: newProductImage,
        spiceLevel: newProductSpice,
        shelfLife: newShelfLife,
        storageInstructions: newStorageCare,
        promotionalBanner: newPromoBanner,
        deliveryNote: newDeliveryNote,
        batchCode: newBatchCode,
        mfgDate: newMfgDate,
        expiryDate: newExpiryDate,
        variants: newVariants.map((v) => ({
          weight: v.weight.trim(),
          originalPrice: Number(v.originalPrice) || Number(v.price),
          price: Number(v.price),
          stock: Number(v.stock),
        })),
      };

      await API.post('/products', payload);
      const freshDates = getDefaultBatchDates();
      setShowAddModal(false);
      setNewProductName('');
      setNewProductCategory('Non-Veg Pickles > Chicken Pickles');
      setNewProductSku('NVP-CHK-BNL-001');
      setNewStockStatus('In Stock (Fresh Batch Ready)');
      setNewProductSpice('Medium-Spicy (Customizable on request)');
      setNewShelfLife('90 Days (3 Months) without artificial preservatives');
      setNewProductDesc('');
      setNewHighlightsText(DEFAULT_HIGHLIGHTS_TEXT);
      setNewProductImage('');
      setNewBatchCode(freshDates.batch);
      setNewMfgDate(freshDates.today);
      setNewExpiryDate(freshDates.expiry);
      setNewVariants(DEFAULT_VARIANTS);
      fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to add new pickle variety');
    }
  };

  const openEditModal = (prod) => {
    const freshDates = getDefaultBatchDates();
    const existingVariants =
      prod.variants?.length > 0
        ? prod.variants.map((v) => ({
            weight: v.weight,
            originalPrice: v.originalPrice || v.price,
            price: v.price,
            stock: v.stock !== undefined ? v.stock : 25,
          }))
        : DEFAULT_VARIANTS;

    setEditingProduct({
      _id: prod._id,
      name: prod.name || '',
      category: prod.category || 'Non-Veg Pickles > Chicken Pickles',
      sku: prod.sku || '',
      stockStatus: prod.stockStatus || 'In Stock (Fresh Batch Ready)',
      description: prod.description || '',
      keyHighlightsText: Array.isArray(prod.keyHighlights)
        ? prod.keyHighlights.join('\n')
        : DEFAULT_HIGHLIGHTS_TEXT,
      image: prod.images?.[0] || '',
      spiceLevel: prod.spiceLevel || 'Medium-Spicy',
      shelfLife: prod.shelfLife || '90 Days (3 Months) without artificial preservatives',
      storageInstructions:
        prod.storageInstructions ||
        'Keep oil layer submerged over the pieces; use a clean, dry spoon every time; store in a cool, dry place or refrigerate for longer freshness.',
      promotionalBanner: prod.promotionalBanner || '',
      deliveryNote:
        prod.deliveryNote ||
        'Dispatch within 1–2 business days; standard delivery in 2–5 business days.',
      batchCode: prod.batchCode || freshDates.batch,
      mfgDate: prod.mfgDate || freshDates.today,
      expiryDate: prod.expiryDate || freshDates.expiry,
      variants: existingVariants,
    });
  };

  const updateEditVariant = (index, field, value) => {
    setEditingProduct((prev) => ({
      ...prev,
      variants: prev.variants.map((v, idx) => (idx === index ? { ...v, [field]: value } : v)),
    }));
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    try {
      await API.put(`/products/${editingProduct._id}`, {
        name: editingProduct.name,
        category: editingProduct.category,
        sku: editingProduct.sku,
        stockStatus: editingProduct.stockStatus,
        description: editingProduct.description,
        keyHighlights: editingProduct.keyHighlightsText,
        image: editingProduct.image,
        spiceLevel: editingProduct.spiceLevel,
        shelfLife: editingProduct.shelfLife,
        storageInstructions: editingProduct.storageInstructions,
        promotionalBanner: editingProduct.promotionalBanner,
        deliveryNote: editingProduct.deliveryNote,
        batchCode: editingProduct.batchCode,
        mfgDate: editingProduct.mfgDate,
        expiryDate: editingProduct.expiryDate,
        variants: editingProduct.variants.map((v) => ({
          weight: v.weight.trim(),
          originalPrice: Number(v.originalPrice) || Number(v.price),
          price: Number(v.price),
          stock: Number(v.stock),
        })),
      });

      setEditingProduct(null);
      fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update product');
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!confirm('Are you sure you want to delete this pickle product?')) return;
    try {
      await API.delete(`/products/${productId}`);
      fetchDashboardData();
    } catch (error) {
      alert('Failed to delete product');
    }
  };

  const handleAddCoupon = async (e) => {
    e.preventDefault();
    try {
      await API.post('/coupons', {
        code: couponCode,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount),
      });

      setShowAddCouponModal(false);
      setCouponCode('');
      setDiscountValue('50');
      setMinOrderAmount('299');
      fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create promo code');
    }
  };

  const handleDeleteCoupon = async (couponId) => {
    if (!confirm('Are you sure you want to delete this coupon?')) return;
    try {
      await API.delete(`/coupons/${couponId}`);
      fetchDashboardData();
    } catch (error) {
      alert('Failed to delete coupon');
    }
  };

  // KPI Metrics Calculations
  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.paymentStatus !== 'REFUNDED')
    .reduce((sum, o) => sum + (o.totalPrice || 0), 0);

  const pendingDispatchCount = orders.filter(
    (o) => o.status === 'Preparing Batch' || o.status === 'Packed'
  ).length;

  const lowStockCount = products.reduce((count, p) => {
    const lowVariants = (p.variants || []).filter((v) => v.stock !== undefined && v.stock <= 5);
    return count + lowVariants.length;
  }, 0);

  const countByStatus = (status) => orders.filter((o) => o.status === status).length;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesTab = activeOrderTab === 'All' || o.status === activeOrderTab;
      if (!matchesTab) return false;
      if (!q) return true;

      return (
        o._id?.toLowerCase().includes(q) ||
        o.customer?.name?.toLowerCase().includes(q) ||
        o.customer?.phone?.toLowerCase().includes(q) ||
        o.customer?.pincode?.toLowerCase().includes(q) ||
        o.trackingId?.toLowerCase().includes(q)
      );
    });
  }, [orders, activeOrderTab, orderSearch]);

  // Client-Side CSV Export for Accounting & GST
  const handleExportCSV = () => {
    if (filteredOrders.length === 0) {
      alert('No orders to export.');
      return;
    }

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'Order ID',
      'Date',
      'Customer Name',
      'Phone',
      'Address',
      'Pincode',
      'Shipping Zone',
      'Items',
      'Items Total (INR)',
      'Discount (INR)',
      'Shipping (INR)',
      'Grand Total (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Courier Partner',
      'Tracking ID',
      'GSTIN',
    ];

    const rows = filteredOrders.map((o) => [
      o._id,
      o.createdAt ? new Date(o.createdAt).toLocaleString('en-IN') : '',
      o.customer?.name || '',
      o.customer?.phone || '',
      o.customer?.address || '',
      o.customer?.pincode || '',
      o.shippingZone || '',
      (o.orderItems || []).map((i) => `${i.quantity}x ${i.name} (${i.weight})`).join('; '),
      o.itemsPrice || 0,
      o.discountPrice || 0,
      o.shippingPrice || 0,
      o.totalPrice || 0,
      o.paymentMethod || '',
      o.paymentStatus || '',
      o.status || '',
      o.courierPartner || '',
      o.trackingId || '',
      o.gstinNumber || '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `chicken-pickle-orders-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* HEADER & ADMIN PROFILE BANNER */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-2xl font-black text-gray-900">Admin Control Center</h1>
              <p className="text-xs text-gray-500">Manage live orders, custom product pricing & offers, stock inventory, courier tracking & coupons</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex bg-gray-100 p-1 rounded-xl">
                <button
                  onClick={() => setActiveView('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeView === 'orders' ? 'bg-white text-red-800 shadow-sm' : 'text-gray-600'
                  }`}
                >
                  Orders ({orders.length})
                </button>
                <button
                  onClick={() => setActiveView('products')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeView === 'products' ? 'bg-white text-red-800 shadow-sm' : 'text-gray-600'
                  }`}
                >
                  Products ({products.length})
                </button>
                <button
                  onClick={() => setActiveView('coupons')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeView === 'coupons' ? 'bg-white text-red-800 shadow-sm' : 'text-gray-600'
                  }`}
                >
                  Coupons ({coupons.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playOrderChime();
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition border ${
                  soundEnabled
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-gray-100 text-gray-500 border-gray-200'
                }`}
                title="Toggle live order sound alert"
              >
                <Volume2 size={14} />
                <span>{soundEnabled ? 'Live Chime ON' : 'Muted'}</span>
              </button>

              <button
                onClick={fetchDashboardData}
                className="p-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition text-xs font-bold"
                title="Refresh Dashboard"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              </button>

              <Link
                href="/"
                className="p-2 bg-amber-100 text-red-900 rounded-xl hover:bg-amber-200 transition flex items-center gap-1.5 text-xs font-bold"
              >
                <ArrowLeft size={14} />
                <span>Storefront</span>
              </Link>

              <button
                onClick={handleLogout}
                className="p-2 bg-red-800 text-white rounded-xl hover:bg-red-900 transition flex items-center gap-1.5 text-xs font-bold"
              >
                <LogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>

          {/* KPI SUMMARY CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-emerald-50/80 border border-emerald-200 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-emerald-800 mb-1">
                <span className="text-[11px] font-bold uppercase">Gross Revenue</span>
                <IndianRupee size={15} />
              </div>
              <p className="text-xl sm:text-2xl font-black text-gray-900">₹{totalRevenue.toLocaleString('en-IN')}</p>
              <span className="text-[10px] text-emerald-700 font-semibold">Excludes cancelled & refunded</span>
            </div>

            <div className="bg-amber-50/80 border border-amber-200 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-amber-900 mb-1">
                <span className="text-[11px] font-bold uppercase">Pending Dispatch</span>
                <Flame size={15} />
              </div>
              <p className="text-xl sm:text-2xl font-black text-gray-900">{pendingDispatchCount}</p>
              <span className="text-[10px] text-amber-800 font-semibold">Preparing or Packed</span>
            </div>

            <div className="bg-blue-50/80 border border-blue-200 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-blue-800 mb-1">
                <span className="text-[11px] font-bold uppercase">Delivered Orders</span>
                <CheckCircle size={15} />
              </div>
              <p className="text-xl sm:text-2xl font-black text-gray-900">{countByStatus('Delivered')}</p>
              <span className="text-[10px] text-blue-700 font-semibold">Completed deliveries</span>
            </div>

            <div
              onClick={() => setActiveView('products')}
              className={`p-4 rounded-2xl border cursor-pointer transition ${
                lowStockCount > 0
                  ? 'bg-red-50 border-red-200 hover:bg-red-100/70'
                  : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
              }`}
            >
              <div className="flex items-center justify-between text-red-800 mb-1">
                <span className="text-[11px] font-bold uppercase">Low Stock Alerts</span>
                <AlertTriangle size={15} />
              </div>
              <p className="text-xl sm:text-2xl font-black text-gray-900">{lowStockCount}</p>
              <span className="text-[10px] text-red-700 font-semibold">Variants with ≤ 5 units</span>
            </div>
          </div>

          {/* ADMIN PROFILE BANNER */}
          {adminProfile && (
            <div
              onClick={() => setShowAdminProfileModal(true)}
              className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-amber-100/60 transition shadow-sm group"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-red-800 text-white rounded-xl flex items-center justify-center font-black text-lg group-hover:scale-105 transition">
                  {adminProfile.name ? adminProfile.name.charAt(0).toUpperCase() : 'A'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900 text-sm group-hover:text-red-800 transition">
                      {adminProfile.name}
                    </span>
                    <span className="bg-red-100 text-red-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Shield size={10} /> Super Admin
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Mail size={12} className="text-gray-400" /> {adminProfile.email}
                    </span>
                    {adminProfile.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} className="text-gray-400" /> {adminProfile.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right text-xs font-bold text-red-800 bg-white px-3 py-1.5 rounded-xl border border-amber-200 shadow-sm">
                Click to View Profile Details ➔
              </div>
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center gap-3 text-red-800 text-xs font-medium">
            <AlertTriangle size={18} className="text-red-600 shrink-0" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* REAL-TIME INCOMING ORDER BANNER */}
        {liveOrderAlert && (
          <div className="bg-emerald-600 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg animate-pulse">
            <div className="text-xs">
              <span className="font-black uppercase tracking-wider block">
                🔔 New Live Order Received!
              </span>
              <span>
                Order <strong>#{liveOrderAlert._id?.slice(-6).toUpperCase()}</strong> from{' '}
                <strong>{liveOrderAlert.customer?.name}</strong> ({liveOrderAlert.customer?.pincode}) •{' '}
                <strong>₹{liveOrderAlert.totalPrice}</strong>
              </span>
            </div>
            <button
              onClick={() => setLiveOrderAlert(null)}
              className="bg-white text-emerald-900 text-xs font-black px-3 py-1.5 rounded-xl"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* VIEW 1: ORDERS DASHBOARD */}
        {activeView === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search orders by customer name, phone, PIN code, Order ID, or tracking ID..."
                  className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                />
                {orderSearch && (
                  <button
                    onClick={() => setOrderSearch('')}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                onClick={handleExportCSV}
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0"
              >
                <Download size={14} />
                <span>Export CSV ({filteredOrders.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'All', label: 'All Orders', count: orders.length, icon: Boxes },
                { id: 'Preparing Batch', label: 'Preparing', count: countByStatus('Preparing Batch'), icon: Flame },
                { id: 'Packed', label: 'Packed', count: countByStatus('Packed'), icon: Package },
                { id: 'Out for Delivery', label: 'Out for Delivery', count: countByStatus('Out for Delivery'), icon: Truck },
                { id: 'Delivered', label: 'Delivered', count: countByStatus('Delivered'), icon: CheckCircle },
                { id: 'Cancelled', label: 'Cancelled', count: countByStatus('Cancelled'), icon: X },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeOrderTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveOrderTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition border ${
                      isActive
                        ? 'bg-red-800 text-white border-red-800 shadow-md'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <Icon size={15} />
                    <span>{tab.label}</span>
                    <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-black ${isActive ? 'bg-white text-red-800' : 'bg-gray-100 text-gray-800'}`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className="text-center py-12 text-gray-500 text-sm font-medium">Loading orders...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-200 text-gray-500">
                <p className="font-bold text-base text-gray-800 mb-1">No matching orders found</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const draft = trackingDrafts[order._id] || {
                    courierPartner: order.courierPartner || '',
                    trackingId: order.trackingId || '',
                  };

                  return (
                    <div key={order._id} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 flex flex-col lg:flex-row justify-between gap-6">
                      <div className="space-y-2 max-w-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                            #{order._id.slice(-6).toUpperCase()}
                          </span>
                          <span className="font-bold text-gray-900 text-base">{order.customer?.name}</span>
                        </div>
                        <p className="text-[11px] text-gray-400">
                          {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : 'N/A'}
                        </p>
                        <p className="text-xs text-gray-600 flex items-center gap-1.5">
                          <Phone size={14} className="text-gray-400" />
                          {order.customer?.phone}
                        </p>
                        <p className="text-xs text-gray-600 flex items-start gap-1.5">
                          <MapPin size={14} className="text-gray-400 mt-0.5 shrink-0" />
                          <span>
                            {order.customer?.address} - <strong>{order.customer?.pincode}</strong>
                            {order.shippingZone && (
                              <span className="block text-[10px] text-gray-400">{order.shippingZone}</span>
                            )}
                          </span>
                        </p>
                        {order.gstinNumber && (
                          <p className="text-[11px] font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded inline-block">
                            GSTIN: {order.gstinNumber}
                          </p>
                        )}
                        <div className="pt-1">
                          <Link
                            href={`/invoice/${order._id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg transition"
                          >
                            <FileText size={12} />
                            <span>View GST Invoice</span>
                          </Link>
                        </div>
                      </div>

                      <div className="flex-1 space-y-2.5 border-t lg:border-t-0 lg:border-l border-gray-100 pt-4 lg:pt-0 lg:pl-6">
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Items Ordered</h4>
                        <div className="space-y-1">
                          {order.orderItems?.map((item, idx) => (
                            <div key={idx} className="text-xs flex justify-between text-gray-800">
                              <span><strong>{item.quantity}x</strong> {item.name} ({item.weight})</span>
                              <span className="font-bold">₹{item.price * item.quantity}</span>
                            </div>
                          ))}
                        </div>
                        <div className="text-xs font-black text-red-800 pt-2 border-t border-gray-100 flex justify-between items-center">
                          <span>Total ({order.paymentMethod}):</span>
                          <span>₹{order.totalPrice}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 bg-gray-50 p-2 rounded-xl border border-gray-200">
                          <span className="text-[11px] font-bold text-gray-600">Payment Status:</span>
                          <select
                            value={order.paymentStatus}
                            onChange={(e) => handlePaymentStatusChange(order._id, e.target.value)}
                            className={`text-[11px] font-black px-2.5 py-1 rounded-lg border cursor-pointer ${
                              order.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : order.paymentStatus === 'REFUNDED'
                                ? 'bg-purple-50 text-purple-800 border-purple-300'
                                : 'bg-amber-50 text-amber-900 border-amber-300'
                            }`}
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="PAID">PAID (Collected)</option>
                            <option value="REFUNDED">REFUNDED</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l border-gray-100 pt-4 lg:pt-0 lg:pl-6 min-w-[230px]">
                        <div>
                          <label className="text-xs font-bold text-gray-700 block mb-1">Order Status</label>
                          <select
                            value={order.status}
                            onChange={(e) => handleStatusChange(order._id, e.target.value)}
                            className="text-xs font-bold p-2.5 border border-gray-300 rounded-xl bg-white text-black focus:outline-none focus:ring-2 focus:ring-red-800 cursor-pointer w-full"
                          >
                            <option value="Preparing Batch" className="text-black bg-white">Preparing Batch 🌶️</option>
                            <option value="Packed" className="text-black bg-white">Packed 📦</option>
                            <option value="Out for Delivery" className="text-black bg-white">Out for Delivery 🚚</option>
                            <option value="Delivered" className="text-black bg-white">Delivered ✅</option>
                            <option value="Cancelled" className="text-black bg-white">Cancelled ❌</option>
                          </select>
                        </div>

                        <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-200 space-y-2">
                          <span className="text-[10px] font-black text-gray-600 uppercase block">
                            Courier & Tracking ID
                          </span>
                          <input
                            type="text"
                            placeholder="Courier (e.g. DTDC / India Post)"
                            value={draft.courierPartner}
                            onChange={(e) => handleTrackingInput(order._id, 'courierPartner', e.target.value)}
                            className="w-full text-[11px] p-2 border border-gray-300 rounded-lg bg-white text-black"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              placeholder="Tracking / AWB No."
                              value={draft.trackingId}
                              onChange={(e) => handleTrackingInput(order._id, 'trackingId', e.target.value)}
                              className="flex-1 text-[11px] p-2 border border-gray-300 rounded-lg bg-white text-black font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTracking(order._id)}
                              disabled={savingTrackingId === order._id}
                              className="bg-gray-900 hover:bg-black text-white text-[11px] font-bold px-2.5 rounded-lg transition disabled:opacity-50"
                            >
                              {savingTrackingId === order._id ? '...' : 'Save'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: PRODUCT & INVENTORY MANAGEMENT */}
        {activeView === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3 bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Active Store Catalog, Offers & Stock</h3>
                <p className="text-xs text-gray-500">Set custom pack sizes, Regular MRP, Offer Price, active offer banners, SKU & batch dates</p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="bg-red-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-red-900 transition flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>Add New Pickle Listing</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((prod) => (
                <div key={prod._id} className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="relative">
                      <img src={prod.images?.[0]} alt={prod.name} className="h-36 w-full object-cover rounded-xl" />
                      {prod.sku && (
                        <span className="absolute bottom-2 left-2 bg-black/75 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                          SKU: {prod.sku}
                        </span>
                      )}
                    </div>

                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-gray-400 block">
                          {prod.category || 'Non-Veg Pickles > Chicken Pickles'}
                        </span>
                        <h4 className="font-bold text-gray-900 text-sm">{prod.name}</h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded-md font-bold">
                            🌶️ {prod.spiceLevel || 'Medium-Spicy'}
                          </span>
                          <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md font-bold">
                            {prod.stockStatus || 'In Stock'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => openEditModal(prod)}
                          className="text-blue-700 hover:text-blue-900 p-1.5 bg-blue-50 rounded-lg transition"
                          title="Edit Listing, Rates & Offers"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(prod._id)}
                          className="text-red-600 hover:text-red-800 p-1.5 bg-red-50 rounded-lg transition"
                          title="Delete Pickle"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 line-clamp-2">{prod.description}</p>

                    {prod.promotionalBanner && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-[10px] font-bold text-emerald-900">
                        🎁 {prod.promotionalBanner}
                      </div>
                    )}

                    {/* FSSAI Batch & Expiry Pill */}
                    <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-1.5 flex items-center justify-between text-[10px] font-bold text-gray-700">
                      <span className="font-mono text-red-900">{prod.batchCode || 'BATCH-2026-A'}</span>
                      <span>Exp: {prod.expiryDate || prod.shelfLife || '90 Days'}</span>
                    </div>
                  </div>
                  
                  <div className="pt-2 border-t border-gray-100 space-y-1.5">
                    {prod.variants?.map((v, i) => {
                      const stockCount = v.stock !== undefined ? v.stock : 25;
                      const isLow = stockCount <= 5;
                      const disc = calcDiscountPercent(v.originalPrice, v.price);
                      return (
                        <div key={i} className="flex justify-between items-center text-xs">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-gray-700">{v.weight}:</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                stockCount === 0
                                  ? 'bg-red-100 text-red-800'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {stockCount === 0 ? 'Out' : `${stockCount} units`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {disc > 0 && (
                              <span className="text-[9px] font-black bg-green-100 text-green-800 px-1.5 py-0.5 rounded">
                                {disc}% OFF
                              </span>
                            )}
                            {v.originalPrice > v.price && (
                              <span className="text-gray-400 line-through text-[11px]">₹{v.originalPrice}</span>
                            )}
                            <span className="font-black text-red-800">₹{v.price}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 3: PROMO CODE & COUPON MANAGEMENT */}
        {activeView === 'coupons' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">Active Promo Coupons</h3>
                <p className="text-xs text-gray-500">Create discount codes for customer checkout</p>
              </div>
              <button
                onClick={() => setShowAddCouponModal(true)}
                className="bg-red-800 text-white text-xs font-bold px-4 py-2 rounded-xl hover:bg-red-900 transition flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>Create Coupon Code</span>
              </button>
            </div>

            {coupons.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-200 text-gray-500">
                <Tag size={36} className="mx-auto text-gray-400 mb-2" />
                <p className="font-bold text-sm text-gray-800">No active coupons created yet</p>
                <p className="text-xs text-gray-500">Click "Create Coupon Code" to offer promo discounts!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {coupons.map((c) => (
                  <div key={c._id} className="bg-white rounded-2xl p-5 border border-amber-200 shadow-sm space-y-3 relative">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="bg-emerald-100 text-emerald-800 font-mono font-black text-sm px-3 py-1 rounded-xl border border-emerald-300 inline-block">
                          {c.code}
                        </span>
                        <span className="text-[10px] font-bold text-gray-500 block mt-1.5">
                          Min Order: ₹{c.minOrderAmount}
                        </span>
                      </div>

                      <button
                        onClick={() => handleDeleteCoupon(c._id)}
                        className="text-red-600 hover:text-red-800 p-1.5 bg-red-50 rounded-lg transition"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-xs">
                      <span className="text-gray-500 font-medium">Discount Value:</span>
                      <span className="font-black text-red-800 text-sm">
                        {c.discountType === 'FLAT' ? `₹${c.discountValue} OFF` : `${c.discountValue}% OFF`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ADD PRODUCT LISTING MODAL (Complete Owner Dashboard Listing Fields) */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-6 max-w-2xl w-full space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div>
                  <h3 className="text-lg font-black text-gray-900">Add Product Listing</h3>
                  <p className="text-[11px] text-gray-500">Enter storefront details, pack sizes, Regular MRP & Offer Prices</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fillSampleAndhraListing}
                    className="bg-amber-100 hover:bg-amber-200 text-red-900 text-[11px] font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition"
                  >
                    <Sparkles size={13} />
                    <span>Fill Sample Listing</span>
                  </button>
                  <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600 p-1">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <form onSubmit={handleAddProduct} className="space-y-3.5">
                {/* Product Title */}
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Product Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Authentic Andhra Boneless Chicken Pickle (Homemade Kodi Pachadi)"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-semibold"
                  />
                </div>

                {/* Category, SKU, Stock Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Category</label>
                    <input
                      type="text"
                      value={newProductCategory}
                      onChange={(e) => setNewProductCategory(e.target.value)}
                      placeholder="Non-Veg Pickles > Chicken Pickles"
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">SKU</label>
                    <input
                      type="text"
                      value={newProductSku}
                      onChange={(e) => setNewProductSku(e.target.value.toUpperCase())}
                      placeholder="NVP-CHK-BNL-001"
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Stock Status</label>
                    <input
                      type="text"
                      value={newStockStatus}
                      onChange={(e) => setNewStockStatus(e.target.value)}
                      placeholder="In Stock (Fresh Batch Ready)"
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                {/* Spice Level & Shelf Life */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Spice Level</label>
                    <input
                      type="text"
                      value={newProductSpice}
                      onChange={(e) => setNewProductSpice(e.target.value)}
                      placeholder="Medium-Spicy (Customizable on request)"
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Shelf Life</label>
                    <input
                      type="text"
                      value={newShelfLife}
                      onChange={(e) => setNewShelfLife(e.target.value)}
                      placeholder="90 Days (3 Months) without artificial preservatives"
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                {/* Product Description */}
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Product Description (Copy for Storefront) *</label>
                  <textarea
                    required
                    rows="3"
                    placeholder="Slow-cooked in small homemade batches using tender, skinless boneless chicken pieces..."
                    value={newProductDesc}
                    onChange={(e) => setNewProductDesc(e.target.value)}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                  />
                </div>

                {/* Key Highlights & Storage Care */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Key Highlights (One per line)</label>
                    <textarea
                      rows="4"
                      value={newHighlightsText}
                      onChange={(e) => setNewHighlightsText(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Storage & Care</label>
                    <textarea
                      rows="4"
                      value={newStorageCare}
                      onChange={(e) => setNewStorageCare(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                {/* Direct Photo Upload OR Image URL */}
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200 space-y-2">
                  <label className="text-xs font-bold text-gray-700 block">Product Photo *</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                      <Upload size={14} />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileSelect(e, false)}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-gray-400">or paste URL:</span>
                    <input
                      type="text"
                      placeholder="https://..."
                      value={newProductImage}
                      onChange={(e) => setNewProductImage(e.target.value)}
                      className="flex-1 min-w-[160px] text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  {newProductImage && (
                    <img
                      src={newProductImage}
                      alt="Preview"
                      className="h-20 w-28 object-cover rounded-xl border border-gray-300"
                    />
                  )}
                </div>

                {/* Pricing, Pack Sizes & Active Offer Table */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-gray-800">
                      Pricing, Pack Sizes & Active Offer (Pack Size | Regular MRP | Offer Price | Stock)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setNewVariants((prev) => [
                          ...prev,
                          { weight: '1kg (Value Pack)', originalPrice: 1699, price: 1349, stock: 25 },
                        ])
                      }
                      className="text-[11px] font-bold text-red-800 hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} /> Add Pack Size
                    </button>
                  </div>

                  {newVariants.map((v, idx) => {
                    const discountPct = calcDiscountPercent(v.originalPrice, v.price);
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center bg-amber-50/70 p-2 rounded-xl border border-amber-200">
                        <input
                          type="text"
                          required
                          placeholder="e.g. 250g (Trial Pack)"
                          value={v.weight}
                          onChange={(e) => updateNewVariant(idx, 'weight', e.target.value)}
                          className="col-span-4 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white font-bold"
                        />
                        <input
                          type="number"
                          required
                          placeholder="Regular MRP"
                          value={v.originalPrice}
                          onChange={(e) => updateNewVariant(idx, 'originalPrice', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white"
                        />
                        <input
                          type="number"
                          required
                          placeholder="Offer ₹"
                          value={v.price}
                          onChange={(e) => updateNewVariant(idx, 'price', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white font-bold"
                        />
                        <input
                          type="number"
                          required
                          min="0"
                          placeholder="Stock"
                          value={v.stock}
                          onChange={(e) => updateNewVariant(idx, 'stock', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white"
                        />
                        <div className="col-span-1 text-center">
                          <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-1 rounded block">
                            {discountPct > 0 ? `${discountPct}%` : '0%'}
                          </span>
                        </div>
                        {newVariants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setNewVariants((prev) => prev.filter((_, i) => i !== idx))}
                            className="col-span-1 text-red-600 hover:text-red-800 flex justify-center"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Promotional Offer Banner & Delivery Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Promotional Offer Banner</label>
                    <textarea
                      rows="2"
                      placeholder="Festive Batch Offer: Flat 20%+ OFF on all pack sizes + Free Delivery on orders above ₹999."
                      value={newPromoBanner}
                      onChange={(e) => setNewPromoBanner(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Delivery & Fulfillment Note</label>
                    <textarea
                      rows="2"
                      placeholder="Dispatch within 1–2 business days; standard delivery in 2–5 business days..."
                      value={newDeliveryNote}
                      onChange={(e) => setNewDeliveryNote(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                {/* Batch Code, MFG & Expiry Dates */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">Batch Code</label>
                    <input
                      type="text"
                      required
                      value={newBatchCode}
                      onChange={(e) => setNewBatchCode(e.target.value.toUpperCase())}
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">MFG Date</label>
                    <input
                      type="date"
                      required
                      value={newMfgDate}
                      onChange={(e) => setNewMfgDate(e.target.value)}
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={newExpiryDate}
                      onChange={(e) => setNewExpiryDate(e.target.value)}
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 bg-gray-100 text-gray-700 text-xs font-bold py-2.5 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-red-800 text-white text-xs font-bold py-2.5 rounded-xl hover:bg-red-900"
                  >
                    Publish Product Listing
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* EDIT PRODUCT LISTING, RATES & OFFERS MODAL */}
        {editingProduct && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-6 max-w-2xl w-full space-y-4 shadow-xl max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <h3 className="text-lg font-black text-gray-900">Edit Product Listing, Rates & Offers</h3>
                  <p className="text-[11px] text-gray-500">Update pack pricing, discounts, stock units, and storefront details</p>
                </div>
                <button
                  onClick={() => setEditingProduct(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleUpdateProduct} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Product Title *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-semibold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Category</label>
                    <input
                      type="text"
                      value={editingProduct.category}
                      onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">SKU</label>
                    <input
                      type="text"
                      value={editingProduct.sku}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value.toUpperCase() })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Stock Status</label>
                    <input
                      type="text"
                      value={editingProduct.stockStatus}
                      onChange={(e) => setEditingProduct({ ...editingProduct, stockStatus: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Spice Level</label>
                    <input
                      type="text"
                      value={editingProduct.spiceLevel}
                      onChange={(e) => setEditingProduct({ ...editingProduct, spiceLevel: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Shelf Life</label>
                    <input
                      type="text"
                      value={editingProduct.shelfLife}
                      onChange={(e) => setEditingProduct({ ...editingProduct, shelfLife: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Product Description *</label>
                  <textarea
                    required
                    rows="3"
                    value={editingProduct.description}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Key Highlights (One per line)</label>
                    <textarea
                      rows="4"
                      value={editingProduct.keyHighlightsText}
                      onChange={(e) => setEditingProduct({ ...editingProduct, keyHighlightsText: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Storage & Care</label>
                    <textarea
                      rows="4"
                      value={editingProduct.storageInstructions}
                      onChange={(e) => setEditingProduct({ ...editingProduct, storageInstructions: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200 space-y-2">
                  <label className="text-xs font-bold text-gray-700 block">Product Photo</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 bg-gray-900 hover:bg-black text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                      <Upload size={14} />
                      <span>{uploadingImage ? 'Uploading...' : 'Change Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileSelect(e, true)}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      required
                      value={editingProduct.image}
                      onChange={(e) => setEditingProduct({ ...editingProduct, image: e.target.value })}
                      className="flex-1 min-w-[160px] text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                {/* Pricing, Pack Sizes & Active Offer */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-gray-800">
                      Pricing, Pack Sizes & Active Offer (Pack Size | Regular MRP | Offer Price | Stock)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct((prev) => ({
                          ...prev,
                          variants: [
                            ...prev.variants,
                            { weight: '1kg (Value Pack)', originalPrice: 1699, price: 1349, stock: 25 },
                          ],
                        }))
                      }
                      className="text-[11px] font-bold text-red-800 hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} /> Add Pack Size
                    </button>
                  </div>

                  {editingProduct.variants.map((v, idx) => {
                    const discountPct = calcDiscountPercent(v.originalPrice, v.price);
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center bg-amber-50/70 p-2 rounded-xl border border-amber-200">
                        <input
                          type="text"
                          required
                          placeholder="Pack Size"
                          value={v.weight}
                          onChange={(e) => updateEditVariant(idx, 'weight', e.target.value)}
                          className="col-span-4 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white font-bold"
                        />
                        <input
                          type="number"
                          required
                          placeholder="Regular MRP"
                          value={v.originalPrice}
                          onChange={(e) => updateEditVariant(idx, 'originalPrice', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white"
                        />
                        <input
                          type="number"
                          required
                          placeholder="Offer ₹"
                          value={v.price}
                          onChange={(e) => updateEditVariant(idx, 'price', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white font-bold"
                        />
                        <input
                          type="number"
                          required
                          min="0"
                          placeholder="Stock"
                          value={v.stock}
                          onChange={(e) => updateEditVariant(idx, 'stock', e.target.value)}
                          className="col-span-2 text-xs p-2 border border-gray-300 rounded-lg text-black bg-white"
                        />
                        <div className="col-span-1 text-center">
                          <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-1 rounded block">
                            {discountPct > 0 ? `${discountPct}%` : '0%'}
                          </span>
                        </div>
                        {editingProduct.variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct((prev) => ({
                                ...prev,
                                variants: prev.variants.filter((_, i) => i !== idx),
                              }))
                            }
                            className="col-span-1 text-red-600 hover:text-red-800 flex justify-center"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Promotional Offer Banner</label>
                    <textarea
                      rows="2"
                      value={editingProduct.promotionalBanner}
                      onChange={(e) => setEditingProduct({ ...editingProduct, promotionalBanner: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Delivery & Fulfillment Note</label>
                    <textarea
                      rows="2"
                      value={editingProduct.deliveryNote}
                      onChange={(e) => setEditingProduct({ ...editingProduct, deliveryNote: e.target.value })}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">Batch Code</label>
                    <input
                      type="text"
                      required
                      value={editingProduct.batchCode}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, batchCode: e.target.value.toUpperCase() })
                      }
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">MFG Date</label>
                    <input
                      type="date"
                      required
                      value={editingProduct.mfgDate}
                      onChange={(e) => setEditingProduct({ ...editingProduct, mfgDate: e.target.value })}
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={editingProduct.expiryDate}
                      onChange={(e) => setEditingProduct({ ...editingProduct, expiryDate: e.target.value })}
                      className="w-full text-xs p-2 border border-gray-300 rounded-xl text-black bg-white"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="flex-1 bg-gray-100 text-gray-700 text-xs font-bold py-2.5 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-red-800 text-white text-xs font-bold py-2.5 rounded-xl hover:bg-red-900"
                  >
                    Save Listing Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* CREATE COUPON MODAL */}
        {showAddCouponModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-xl">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                <Tag className="text-red-800" size={20} />
                <h3 className="text-lg font-black text-gray-900">Create New Coupon</h3>
              </div>

              <form onSubmit={handleAddCoupon} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Coupon Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SPICY50"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white uppercase font-mono tracking-wider"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Discount Type</label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="w-full text-xs font-bold p-2.5 border border-gray-300 rounded-xl text-black bg-white"
                    >
                      <option value="FLAT">Flat ₹ OFF</option>
                      <option value="PERCENTAGE">Percentage % OFF</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Discount Amount</label>
                    <input
                      type="number"
                      required
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Minimum Order Amount (₹)</label>
                  <input
                    type="number"
                    required
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full text-xs p-2.5 border border-gray-300 rounded-xl text-black bg-white font-medium"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCouponModal(false)}
                    className="flex-1 bg-gray-100 text-gray-700 text-xs font-bold py-2.5 rounded-xl hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-red-800 text-white text-xs font-bold py-2.5 rounded-xl hover:bg-red-900"
                  >
                    Save Coupon
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ADMIN PROFILE DETAILS MODAL */}
        {showAdminProfileModal && adminProfile && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-xl border border-gray-200 relative">
              <button
                onClick={() => setShowAdminProfileModal(false)}
                className="absolute right-4 top-4 p-1.5 text-gray-400 hover:text-gray-600 bg-gray-100 rounded-full"
              >
                <X size={16} />
              </button>

              <div className="text-center pt-2">
                <div className="w-16 h-16 bg-red-800 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 font-black text-2xl shadow-md">
                  {adminProfile.name ? adminProfile.name.charAt(0).toUpperCase() : 'A'}
                </div>
                <h3 className="text-xl font-black text-gray-900">{adminProfile.name}</h3>
                <span className="text-xs font-bold text-red-800 bg-red-100 px-3 py-1 rounded-full inline-block mt-1">
                  Full Store Administrator 🛡️
                </span>
              </div>

              <div className="bg-gray-50 p-4 rounded-2xl space-y-3 text-xs border border-gray-200">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Mail size={14} className="text-red-800" /> Admin Email:
                  </span>
                  <span className="font-bold text-gray-900">{adminProfile.email}</span>
                </div>

                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Phone size={14} className="text-red-800" /> Phone Contact:
                  </span>
                  <span className="font-bold text-gray-900">{adminProfile.phone || 'N/A'}</span>
                </div>

                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <span className="text-gray-500 flex items-center gap-1.5">
                    <Shield size={14} className="text-red-800" /> Access Privileges:
                  </span>
                  <span className="font-bold text-green-700">Orders, Products, Pricing, Offers & Payments</span>
                </div>
              </div>

              <button
                onClick={() => setShowAdminProfileModal(false)}
                className="w-full bg-red-800 text-white font-bold py-3 rounded-xl hover:bg-red-900 transition text-xs"
              >
                Close Profile
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}