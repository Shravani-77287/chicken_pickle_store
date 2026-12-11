// frontend/app/invoice/[id]/page.js
'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import API from '../../../lib/api';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';

export default function InvoicePage() {
  const params = useParams();
  const id = params?.id;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    API.get(`/orders/invoice/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-600">
        Generating Tax Invoice...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4 space-y-4">
        <p className="text-base font-black text-gray-900">Invoice not found</p>
        <Link href="/orders" className="bg-red-800 text-white text-xs font-bold px-5 py-2.5 rounded-full">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const invoiceNo = `INV-${order._id.slice(-6).toUpperCase()}`;
  const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Back-calculate 5% GST component (Packaged Food HSN 1602) included in MRP
  const taxableBase = Math.round((order.itemsPrice / 1.05) * 100) / 100;
  const gstAmount = Math.round((order.itemsPrice - taxableBase) * 100) / 100;

  return (
    <main className="min-h-screen bg-gray-100 py-8 px-4 print:bg-white print:py-0 print:px-0">
      {/* Top Action Bar (Hidden when printing/saving PDF) */}
      <div className="max-w-3xl mx-auto mb-4 flex items-center justify-between print:hidden">
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 px-4 py-2 rounded-full transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Orders</span>
        </Link>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 text-xs font-black text-white bg-red-800 hover:bg-red-900 px-5 py-2.5 rounded-full shadow-sm transition"
        >
          <Printer size={15} />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* A4 Invoice Sheet */}
      <div className="max-w-3xl mx-auto bg-white rounded-3xl p-8 sm:p-10 border border-gray-200 shadow-sm space-y-8 print:shadow-none print:border-none print:rounded-none print:p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-gray-200 pb-6">
          <div>
            <h1 className="text-2xl font-black text-red-800 tracking-wide">CHICKEN PICKLE STORE</h1>
            <p className="text-xs text-gray-500 mt-1">
              Homestyle Foods • Hyderabad, Telangana - 500001
            </p>
            <p className="text-xs font-bold text-gray-700 mt-1 flex items-center gap-1">
              <ShieldCheck size={14} className="text-emerald-600" /> FSSAI Reg No: 23626000000000
            </p>
          </div>

          <div className="sm:text-right">
            <span className="text-xs font-black uppercase tracking-widest text-gray-400 block">
              Tax Invoice / Bill of Supply
            </span>
            <p className="text-lg font-black text-gray-900 mt-0.5">{invoiceNo}</p>
            <p className="text-xs text-gray-600">Date: {orderDate}</p>
            <span
              className={`inline-block mt-1.5 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                order.paymentStatus === 'PAID'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : order.paymentStatus === 'REFUNDED'
                  ? 'bg-purple-50 text-purple-800 border-purple-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              Payment: {order.paymentStatus}
            </span>
          </div>
        </div>

        {/* Customer & Dispatch Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
            <span className="text-[10px] font-black uppercase text-gray-400 block">
              Billed & Shipped To
            </span>
            <p className="font-black text-sm text-gray-900">{order.customer?.name}</p>
            <p className="text-gray-700">{order.customer?.address}</p>
            <p className="font-bold text-gray-800">PIN: {order.customer?.pincode}</p>
            <p className="text-gray-600">Phone: +91 {order.customer?.phone}</p>
            {order.gstinNumber && (
              <p className="font-mono font-bold text-blue-800 pt-1">
                Customer GSTIN: {order.gstinNumber}
              </p>
            )}
          </div>

          <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-1">
            <span className="text-[10px] font-black uppercase text-gray-400 block">
              Order & Payment Reference
            </span>
            <p className="text-gray-700">
              <strong>Order ID:</strong> #{order._id.toUpperCase()}
            </p>
            <p className="text-gray-700">
              <strong>Payment Mode:</strong> {order.paymentMethod}
            </p>
            {order.paymentResult?.id && (
              <p className="text-gray-700 font-mono text-[11px]">
                <strong>Txn ID:</strong> {order.paymentResult.id}
              </p>
            )}
            <p className="text-gray-700">
              <strong>Fulfillment Status:</strong> {order.status}
            </p>
            {order.trackingId && (
              <p className="text-gray-700">
                <strong>Courier:</strong> {order.courierPartner || 'Partner'} ({order.trackingId})
              </p>
            )}
          </div>
        </div>

        {/* Itemised Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-3 pr-2">#</th>
                <th className="py-3 px-2">Pickle Variety & Net Weight</th>
                <th className="py-3 px-2">HSN</th>
                <th className="py-3 px-2 text-center">Qty</th>
                <th className="py-3 px-2 text-right">Rate (₹)</th>
                <th className="py-3 pl-2 text-right">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {order.orderItems?.map((item, idx) => (
                <tr key={idx} className="text-gray-800">
                  <td className="py-3 pr-2 font-bold text-gray-400">{idx + 1}</td>
                  <td className="py-3 px-2">
                    <span className="font-bold text-gray-900">{item.name}</span>
                    <span className="text-gray-500 block text-[11px]">Net Pack: {item.weight}</span>
                  </td>
                  <td className="py-3 px-2 font-mono text-gray-500">1602</td>
                  <td className="py-3 px-2 text-center font-bold">{item.quantity}</td>
                  <td className="py-3 px-2 text-right">₹{item.price.toFixed(2)}</td>
                  <td className="py-3 pl-2 text-right font-bold">
                    ₹{(item.price * item.quantity).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Breakup */}
        <div className="flex justify-end border-t border-gray-200 pt-5">
          <div className="w-full sm:w-72 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Items Subtotal (Incl. GST):</span>
              <span className="font-bold text-gray-900">₹{order.itemsPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-gray-400">
              <span>Taxable Value (₹{taxableBase}) + 5% GST:</span>
              <span>₹{gstAmount.toFixed(2)}</span>
            </div>

            {order.discountPrice > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Coupon Discount {order.couponCode ? `(${order.couponCode})` : ''}:</span>
                <span>-₹{order.discountPrice.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between text-gray-600">
              <span>Delivery Charges:</span>
              <span className="font-bold text-gray-900">
                {order.shippingPrice === 0 ? 'FREE (₹0.00)' : `₹${order.shippingPrice.toFixed(2)}`}
              </span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>Packaging & Handling:</span>
              <span className="font-bold text-gray-900">
                ₹{(order.handlingPrice ?? 12).toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between text-base font-black text-red-800 border-t-2 border-gray-900 pt-2.5">
              <span>Grand Total:</span>
              <span>₹{order.totalPrice.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="border-t border-gray-100 pt-4 text-[11px] text-gray-400 flex flex-wrap justify-between gap-2">
          <span>This is a computer-generated invoice and does not require a physical signature.</span>
          <span className="font-bold text-gray-600">Thank you for choosing Chicken Pickle Store!</span>
        </div>
      </div>
    </main>
  );
}