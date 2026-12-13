// frontend/app/orders/page.js
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import API from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useCart } from '../../context/CartContext';
import CartDrawer from '../../components/CartDrawer';
import {
  ArrowLeft,
  Package,
  RefreshCw,
  FileText,
  RotateCcw,
  Copy,
  Check,
  MapPin,
  XCircle,
  Truck,
  Flame,
  CheckCircle,
  ShoppingBag,
  Calendar,
  Zap,
} from 'lucide-react';

const formatDeliveryDateLabel = (dateStr) => {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'Delivered':
      return {
        style: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        icon: CheckCircle,
      };
    case 'Out for Delivery':
      return {
        style: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Truck,
      };
    case 'Packed':
      return {
        style: 'bg-amber-100 text-amber-900 border-amber-200',
        icon: Package,
      };
    case 'Cancelled':
      return {
        style: 'bg-red-100 text-red-800 border-red-200',
        icon: XCircle,
      };
    default:
      return {
        style: 'bg-orange-100 text-orange-900 border-orange-200',
        icon: Flame,
      };
  }
};

export default function MyOrdersPage() {
  const router = useRouter();
  const { addToCart, setIsCartOpen } = useCart();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const fetchMyOrders = async () => {
    const token = localStorage.getItem('customer_token');
    if (!token) {
      router.push('/login');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await API.get('/orders/my-orders');
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('customer_token');
        localStorage.removeItem('customer_user');
        router.push('/login');
      } else {
        setError(err.response?.data?.message || 'Failed to load your orders');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyOrders();

    const socket = getSocket();
    if (socket) {
      const handleOrderUpdated = (updatedOrder) => {
        setOrders((prev) =>
          prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
        );
      };
      socket.on('order-updated', handleOrderUpdated);
      return () => {
        socket.off('order-updated', handleOrderUpdated);
      };
    }
  }, []);

  const handleCopyId = (orderId) => {
    navigator.clipboard.writeText(orderId);
    setCopiedId(orderId);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const handleReorder = (order) => {
    (order.orderItems || []).forEach((item) => {
      const productId =
        typeof item.product === 'object' ? item.product?._id : item.product;
      const itemImage =
        item.image ||
        (typeof item.product === 'object' ? item.product?.images?.[0] : '') ||
        '';

      const productObj = {
        _id: productId || `reorder_${item.name}`,
        name: item.name,
        images: itemImage ? [itemImage] : [],
      };

      const variantObj = {
        weight: item.weight || '250g',
        price: item.price,
        originalPrice: item.price + 50,
      };

      for (let i = 0; i < (item.quantity || 1); i++) {
        addToCart(productObj, variantObj);
      }
    });

    setIsCartOpen(true);
  };

  const handleCancelOrder = async (orderId) => {
    if (!confirm('Are you sure you want to cancel this order?')) return;
    setCancellingId(orderId);
    try {
      const res = await API.put(`/orders/${orderId}/cancel`);
      const updated = res.data?.order;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      } else {
        fetchMyOrders();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to cancel this order');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="min-h-screen bg-amber-50 text-gray-900 pb-16">
      <header className="bg-white border-b border-amber-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-4 py-2 rounded-full transition"
          >
            <ArrowLeft size={15} />
            <span>Back to Store</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/track"
              className="text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-full transition"
            >
              Track Order
            </Link>
            <button
              type="button"
              onClick={fetchMyOrders}
              className="p-2 rounded-full bg-amber-100 text-red-900 hover:bg-amber-200 transition"
              title="Refresh Orders"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">My Orders</h1>
          <p className="text-xs text-gray-500 mt-1">
            View your ordered pickle jars, expected delivery dates, GST invoices, and live status
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-xs font-bold p-4 rounded-2xl">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="bg-white rounded-3xl p-6 border border-amber-200 h-48 animate-pulse"
              />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-amber-200 shadow-sm space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-red-800 flex items-center justify-center mx-auto">
              <ShoppingBag size={32} />
            </div>
            <h2 className="text-lg font-black text-gray-900">No orders placed yet</h2>
            <p className="text-xs text-gray-500 max-w-xs mx-auto">
              Once you order your first batch of homestyle chicken pickle, it will appear here with photos and live tracking.
            </p>
            <Link
              href="/"
              className="inline-block mt-2 bg-red-800 hover:bg-red-900 text-white text-xs font-bold px-6 py-2.5 rounded-full transition"
            >
              Browse Pickles
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const badge = getStatusBadge(order.status);
              const StatusIcon = badge.icon;
              const isExpress = order.deliverySpeed === 'EXPRESS';

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-3xl p-5 sm:p-6 border border-amber-200 shadow-sm space-y-4"
                >
                  {/* Order Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-gray-900">
                          Order #{order._id.slice(-6).toUpperCase()}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopyId(order._id)}
                          className="text-[10px] font-bold text-gray-600 hover:text-red-800 bg-gray-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1 transition"
                        >
                          {copiedId === order._id ? (
                            <>
                              <Check size={11} className="text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy ID</span>
                            </>
                          )}
                        </button>

                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full border ${badge.style}`}
                        >
                          <StatusIcon size={12} />
                          <span>{order.status}</span>
                        </span>

                        {isExpress && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-red-900 border border-amber-300">
                            <Zap size={10} className="fill-amber-500 text-amber-600" /> Express Delivery
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-gray-500">
                        Placed on{' '}
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleString('en-IN')
                          : 'N/A'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-lg font-black text-red-800 block">
                        ₹{order.totalPrice}
                      </span>
                      <span className="text-[11px] font-bold text-gray-500">
                        {order.paymentMethod} • {order.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Expected Delivery Date Banner */}
                  {order.status !== 'Cancelled' && order.estimatedDeliveryDate && (
                    <div className="bg-emerald-50/90 border border-emerald-200 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                        <Calendar size={14} className="text-emerald-700" />
                        <span>
                          {order.status === 'Delivered' ? 'Delivered / Expected Date:' : 'Expected Delivery Date:'}{' '}
                          <strong>{formatDeliveryDateLabel(order.estimatedDeliveryDate)}</strong>
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {order.customer?.cityState || order.shippingZone}
                      </span>
                    </div>
                  )}

                  {/* Ordered Items with Product Images */}
                  <div className="divide-y divide-gray-100">
                    {(order.orderItems || []).map((item, idx) => {
                      const productSlug =
                        typeof item.product === 'object'
                          ? item.product?.slug || item.product?._id
                          : item.product;

                      const imageUrl =
                        item.image ||
                        (typeof item.product === 'object'
                          ? item.product?.images?.[0]
                          : '') ||
                        '';

                      return (
                        <div
                          key={idx}
                          className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={item.name}
                                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-amber-200 bg-amber-50 shrink-0"
                              />
                            ) : (
                              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-amber-200 bg-amber-100 text-red-800 flex items-center justify-center shrink-0">
                                <Package size={22} />
                              </div>
                            )}

                            <div className="min-w-0">
                              {productSlug ? (
                                <Link
                                  href={`/product/${productSlug}`}
                                  className="font-bold text-sm text-gray-900 hover:text-red-800 transition block truncate"
                                >
                                  {item.name}
                                </Link>
                              ) : (
                                <p className="font-bold text-sm text-gray-900 truncate">
                                  {item.name}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-[11px] font-bold bg-amber-100 text-red-900 px-2 py-0.5 rounded-md">
                                  {item.weight} Jar
                                </span>
                                <span className="text-xs text-gray-500 font-semibold">
                                  Qty: {item.quantity} × ₹{item.price}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="font-black text-sm text-gray-900 shrink-0">
                            ₹{item.price * item.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Delivery Address & Courier Info */}
                  <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-700">
                    <div className="flex items-start gap-2">
                      <MapPin size={15} className="text-red-800 shrink-0 mt-0.5" />
                      <span>
                        <strong>{order.customer?.name}</strong> • {order.customer?.address} —{' '}
                        <strong>{order.customer?.pincode}</strong>
                      </span>
                    </div>

                    {order.trackingId && (
                      <span className="text-[11px] font-mono font-bold bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-xl">
                        {order.courierPartner || 'Courier'}: {order.trackingId}
                      </span>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href="/track"
                        className="text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                      >
                        <Truck size={14} className="text-red-800" />
                        <span>Track Live</span>
                      </Link>

                      <Link
                        href={`/invoice/${order._id}`}
                        className="text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                      >
                        <FileText size={14} />
                        <span>GST Invoice</span>
                      </Link>
                    </div>

                    <div className="flex items-center gap-2">
                      {order.status === 'Preparing Batch' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order._id)}
                          disabled={cancellingId === order._id}
                          className="text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3.5 py-2 rounded-xl transition disabled:opacity-50"
                        >
                          {cancellingId === order._id ? 'Cancelling...' : 'Cancel Order'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="text-xs font-black text-white bg-red-800 hover:bg-red-900 px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 shadow-sm"
                      >
                        <RotateCcw size={13} />
                        <span>Reorder</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CartDrawer />
    </main>
  );
}