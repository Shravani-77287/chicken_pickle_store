// frontend/app/track/page.js
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import API from '../../lib/api';
import { getSocket } from '../../lib/socket';
import {
  ArrowLeft,
  Search,
  Package,
  Truck,
  CheckCircle,
  Flame,
  MapPin,
  Copy,
  Check,
  XCircle,
  ExternalLink,
  FileText,
  Calendar,
  Zap,
} from 'lucide-react';

const STEPS = ['Preparing Batch', 'Packed', 'Out for Delivery', 'Delivered'];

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

const getCourierTrackingUrl = (partner, trackingId) => {
  const p = String(partner || '').toLowerCase();
  const id = encodeURIComponent(String(trackingId || '').trim());

  if (p.includes('dtdc')) return `https://www.dtdc.in/tracking.asp?strCnno=${id}`;
  if (p.includes('india post') || p.includes('speed post'))
    return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`;
  if (p.includes('delhivery')) return `https://www.delhivery.com/track/package/${id}`;
  if (p.includes('bluedart') || p.includes('blue dart'))
    return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${id}`;

  return `https://www.google.com/search?q=${encodeURIComponent(`${partner} tracking ${trackingId}`)}`;
};

export default function TrackOrderPage() {
  const [identifier, setIdentifier] = useState('');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleOrderUpdated = (updatedOrder) => {
      setOrders((prev) =>
        prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
      );
    };

    socket.on('order-updated', handleOrderUpdated);
    return () => {
      socket.off('order-updated', handleOrderUpdated);
    };
  }, []);

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) return;

    setLoading(true);
    setError('');
    setOrders([]);

    try {
      const res = await API.get(`/orders/track/${identifier.trim()}`);
      setOrders(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'No orders found for that phone number or Order ID.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (value, key) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  return (
    <main className="min-h-screen bg-amber-50 text-gray-900 pb-16">
      <header className="bg-white border-b border-amber-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-red-900 bg-amber-100 hover:bg-amber-200 px-4 py-2 rounded-full transition"
          >
            <ArrowLeft size={15} />
            <span>Go Back to Store</span>
          </Link>

          <Link
            href="/orders"
            className="text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3.5 py-2 rounded-full transition"
          >
            My Orders
          </Link>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-10 space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" /> Live Real-Time Tracking
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Track Your Pickle Order</h1>
          <p className="text-xs text-gray-500">
            Enter your 10-digit registered phone number or Order ID to watch live status updates
          </p>
        </div>

        <form
          onSubmit={handleTrack}
          className="bg-white p-3 rounded-2xl border border-amber-200 shadow-sm flex gap-2"
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter 10-digit Phone Number or Order ID..."
              className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold text-gray-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-red-800 hover:bg-red-900 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold p-4 rounded-2xl text-center">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {orders.map((order) => {
            const currentStepIndex = STEPS.indexOf(order.status);
            const hasCourierInfo = Boolean(order.courierPartner || order.trackingId);
            const isExpress = order.deliverySpeed === 'EXPRESS';

            return (
              <div
                key={order._id}
                className="bg-white rounded-3xl p-6 border border-amber-200 shadow-sm space-y-5"
              >
                <div className="flex flex-wrap justify-between items-start gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black text-gray-900">
                        Order #{order._id.slice(-6).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(order._id, `order-${order._id}`)}
                        className="text-[10px] font-bold text-gray-600 hover:text-red-800 bg-gray-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1 transition"
                      >
                        {copiedKey === `order-${order._id}` ? (
                          <>
                            <Check size={11} className="text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>Copy Order ID</span>
                          </>
                        )}
                      </button>
                      <Link
                        href={`/invoice/${order._id}`}
                        className="text-[10px] font-bold text-red-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1 transition"
                      >
                        <FileText size={11} />
                        <span>Invoice</span>
                      </Link>
                      {isExpress && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-red-900 border border-amber-300">
                          <Zap size={10} className="fill-amber-500 text-amber-600" /> Express
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-black text-red-800 block">₹{order.totalPrice}</span>
                    <span className="text-[10px] font-bold text-gray-500">
                      {order.paymentMethod} • {order.paymentStatus}
                    </span>
                  </div>
                </div>

                {/* Expected Delivery Date Highlight */}
                {order.status !== 'Cancelled' && order.estimatedDeliveryDate && (
                  <div className="bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <Calendar size={14} className="text-emerald-700" />
                      <span>
                        Expected Delivery:{' '}
                        <strong>{formatDeliveryDateLabel(order.estimatedDeliveryDate)}</strong>
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700">
                      {order.customer?.cityState || order.shippingZone}
                    </span>
                  </div>
                )}

                {/* Progress Stepper */}
                {order.status === 'Cancelled' ? (
                  <div className="bg-red-50 border border-red-200 p-3.5 rounded-2xl flex items-center gap-2 text-red-800 text-xs font-bold">
                    <XCircle size={18} />
                    <span>This order was cancelled.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {STEPS.map((step, idx) => {
                      const isDone = idx <= currentStepIndex;
                      const icons = [Flame, Package, Truck, CheckCircle];
                      const StepIcon = icons[idx];
                      const historyEntry = (order.statusHistory || []).find((h) => h.status === step);

                      return (
                        <div key={step} className="text-center space-y-1">
                          <div
                            className={`w-9 h-9 mx-auto rounded-full flex items-center justify-center transition ${
                              isDone
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-gray-100 text-gray-400'
                            }`}
                          >
                            <StepIcon size={16} />
                          </div>
                          <p
                            className={`text-[10px] font-bold leading-tight ${
                              isDone ? 'text-gray-900' : 'text-gray-400'
                            }`}
                          >
                            {step}
                          </p>
                          {historyEntry?.timestamp && (
                            <span className="text-[9px] text-gray-400 block">
                              {new Date(historyEntry.timestamp).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Courier Partner & Tracking ID */}
                {hasCourierInfo && (
                  <div className="bg-blue-50/80 border border-blue-200 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-[10px] font-black text-blue-800 uppercase block">
                        Shipment Dispatch Details
                      </span>
                      <p className="font-bold text-gray-900 mt-0.5">
                        {order.courierPartner || 'Courier Partner'}{' '}
                        {order.trackingId && (
                          <span className="font-mono text-blue-900">• {order.trackingId}</span>
                        )}
                      </p>
                    </div>

                    {order.trackingId && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(order.trackingId, `track-${order._id}`)}
                          className="bg-white border border-blue-200 text-blue-800 font-bold text-[11px] px-3 py-1.5 rounded-xl flex items-center gap-1 hover:bg-blue-100 transition"
                        >
                          {copiedKey === `track-${order._id}` ? (
                            <>
                              <Check size={13} className="text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span>Copy ID</span>
                            </>
                          )}
                        </button>

                        <a
                          href={getCourierTrackingUrl(order.courierPartner, order.trackingId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] px-3 py-1.5 rounded-xl inline-flex items-center gap-1 transition"
                        >
                          <span>Courier Site</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Items & Address */}
                <div className="space-y-1.5 text-xs pt-2 border-t border-gray-100">
                  {order.orderItems?.map((item, i) => (
                    <div key={i} className="flex justify-between text-gray-700">
                      <span>
                        <strong>{item.quantity}x</strong> {item.name} ({item.weight})
                      </span>
                      <span className="font-bold">₹{item.price * item.quantity}</span>
                    </div>
                  ))}
                  {isExpress && (
                    <div className="flex justify-between text-red-800 font-bold">
                      <span>⚡ Fast Express Delivery Charge</span>
                      <span>+₹{order.expressFee || 60}</span>
                    </div>
                  )}
                </div>

                <div className="bg-amber-50/70 p-3 rounded-2xl text-[11px] text-gray-700 flex items-start gap-2">
                  <MapPin size={14} className="text-red-800 shrink-0 mt-0.5" />
                  <span>
                    {order.customer?.name} • {order.customer?.address} —{' '}
                    <strong>{order.customer?.pincode}</strong>{' '}
                    {(order.customer?.cityState || order.shippingZone) && (
                      <span className="text-gray-500">
                        ({order.customer?.cityState || order.shippingZone})
                      </span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}