// frontend/components/CartDrawer.js
'use client';

import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import API from '../lib/api';
import { useRouter } from 'next/navigation';
import {
  X,
  FileText,
  Truck,
  Package,
  ChevronRight,
  ChevronUp,
  PhoneCall,
  DoorOpen,
  ShieldCheck,
  BellOff,
  Bell,
  MapPin,
  CheckCircle2,
  Loader2,
  Check,
  Tag,
  MessageCircle,
  Plus,
  Trash2,
  Zap,
  Calendar,
} from 'lucide-react';

const EXPRESS_FEE = 60;

const loadRazorpaySDK = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const getAddressStorageKey = () => {
  try {
    const rawUser = localStorage.getItem('customer_user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      const uid = u?._id || u?.id || u?.email;
      if (uid) return `pickle_addresses_${String(uid).toLowerCase().trim()}`;
    }
  } catch (e) {}
  return 'pickle_addresses_guest';
};

const formatDateFromOffset = (daysToAdd) => {
  const d = new Date();
  d.setDate(d.getDate() + daysToAdd);
  return {
    iso: d.toISOString().slice(0, 10),
    display: d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  };
};

const getZoneShippingInfo = (pincode) => {
  const clean = String(pincode || '').trim();
  const prefix2 = clean.slice(0, 2);

  if (['50', '51', '52', '53'].includes(prefix2)) {
    return {
      baseFee: 30,
      zoneName: 'Telangana & AP (Local)',
      standardDays: 2,
      expressDays: 1,
      standardEta: '1–2 Days',
      expressEta: 'Next Day (24 Hrs)',
    };
  }
  if (['56', '60', '40', '11', '70', '38'].includes(prefix2)) {
    return {
      baseFee: 50,
      zoneName: 'Metro & South Zone',
      standardDays: 4,
      expressDays: 2,
      standardEta: '2–4 Days',
      expressEta: '1–2 Days',
    };
  }
  return {
    baseFee: 70,
    zoneName: 'Rest of India',
    standardDays: 6,
    expressDays: 3,
    standardEta: '3–6 Days',
    expressEta: '2–3 Days',
  };
};

function CartDrawer() {
  const { cartItems = [], isCartOpen, setIsCartOpen, updateQuantity, clearCart } = useCart();
  const router = useRouter();

  const items = cartItems || [];

  // Multi-select delivery instruction checkboxes + custom note
  const [selectedInstructions, setSelectedInstructions] = useState(['Leave at door']);
  const [customDeliveryNote, setCustomDeliveryNote] = useState('');

  const [deliverySpeed, setDeliverySpeed] = useState('STANDARD');
  const [showGstinInput, setShowGstinInput] = useState(false);
  const [gstin, setGstin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Razorpay (Cards / UPI / NetBanking)');
  const [showPaymentMenu, setShowPaymentMenu] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [lastOrderDetails, setLastOrderDetails] = useState(null);

  // Coupon States
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  // Multiple Saved Addresses & Active Customer Address
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressLabel, setAddressLabel] = useState('Home');
  const [customer, setCustomer] = useState({
    name: '',
    phone: '',
    address: '',
    pincode: '',
  });

  // Live PIN Lookup State
  const [pinLookup, setPinLookup] = useState({
    checking: false,
    valid: true,
    cityState: '',
    error: '',
  });

  useEffect(() => {
    if (!isCartOpen) return;
    try {
      const rawUser = localStorage.getItem('customer_user');
      const userObj = rawUser ? JSON.parse(rawUser) : null;
      const addrKey = getAddressStorageKey();
      const rawList = localStorage.getItem(addrKey);
      let list = rawList ? JSON.parse(rawList) : [];

      const legacyAddr = localStorage.getItem('pickle_saved_address');
      if (list.length === 0 && legacyAddr) {
        const parsedLegacy = JSON.parse(legacyAddr);
        if (parsedLegacy?.address) {
          list = [
            {
              id: `addr_${Date.now()}`,
              label: 'Home',
              name: userObj?.name || '',
              phone: userObj?.phone || '',
              address: parsedLegacy.address,
              pincode: parsedLegacy.pincode || '',
            },
          ];
          localStorage.setItem(addrKey, JSON.stringify(list));
        }
      }

      setSavedAddresses(list);

      if (list.length > 0) {
        const primary = list[0];
        setCustomer((prev) =>
          prev.address
            ? prev
            : {
                name: primary.name || userObj?.name || '',
                phone: primary.phone || userObj?.phone || '',
                address: primary.address || '',
                pincode: primary.pincode || '',
              }
        );
      } else {
        setCustomer((prev) => ({
          name: prev.name || userObj?.name || '',
          phone: prev.phone || userObj?.phone || '',
          address: prev.address || '',
          pincode: prev.pincode || '',
        }));
      }
    } catch (e) {}
  }, [isCartOpen]);

  // Auto City/State Lookup via India Post API when 6-digit PIN is entered
  useEffect(() => {
    const pin = customer.pincode.trim();
    if (pin.length !== 6) {
      setPinLookup({ checking: false, valid: true, cityState: '', error: '' });
      return;
    }

    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setPinLookup({
        checking: false,
        valid: false,
        cityState: '',
        error: 'Invalid PIN format (cannot start with 0)',
      });
      return;
    }

    let cancelled = false;
    setPinLookup((prev) => ({ ...prev, checking: true, error: '' }));

    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const entry = Array.isArray(data) ? data[0] : null;
        if (entry?.Status === 'Success' && entry.PostOffice?.length > 0) {
          const po = entry.PostOffice[0];
          setPinLookup({
            checking: false,
            valid: true,
            cityState: `${po.District}, ${po.State}`,
            error: '',
          });
        } else {
          setPinLookup({
            checking: false,
            valid: false,
            cityState: '',
            error: 'PIN code not found in India Post directory',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPinLookup({
            checking: false,
            valid: true,
            cityState: getZoneShippingInfo(pin).zoneName,
            error: '',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [customer.pincode]);

  useEffect(() => {
    if (items.length > 0 && orderSuccess) {
      setOrderSuccess(false);
      setLastOrderDetails(null);
    }
  }, [items.length, orderSuccess]);

  const handlingCharge = items.length > 0 ? 12 : 0;

  const itemsTotal = items.reduce(
    (acc, item) => acc + (item.selectedVariant?.price || 0) * item.quantity,
    0
  );

  useEffect(() => {
    if (!appliedCoupon?.code) return;
    if (itemsTotal === 0) {
      setAppliedCoupon(null);
      return;
    }

    API.post('/coupons/apply', {
      code: appliedCoupon.code,
      itemsTotal,
    })
      .then((res) => setAppliedCoupon(res.data))
      .catch((err) => {
        setAppliedCoupon(null);
        setCouponError(err.response?.data?.message || 'Coupon removed: minimum order not met');
      });
  }, [itemsTotal, appliedCoupon?.code]);

  const handleCloseDrawer = () => {
    setOrderSuccess(false);
    setLastOrderDetails(null);
    setIsCartOpen(false);
  };

  if (!isCartOpen) return null;

  const itemsOriginalTotal = items.reduce((acc, item) => {
    const origPrice =
      item.selectedVariant?.originalPrice || (item.selectedVariant?.price || 0) + 50;
    return acc + origPrice * item.quantity;
  }, 0);

  const itemSavings = itemsOriginalTotal - itemsTotal;
  const zoneInfo = getZoneShippingInfo(customer.pincode);
  const standardDateObj = formatDateFromOffset(zoneInfo.standardDays);
  const expressDateObj = formatDateFromOffset(zoneInfo.expressDays);
  const selectedDateObj =
    deliverySpeed === 'EXPRESS' ? expressDateObj : standardDateObj;

  const isFreeDelivery = itemsTotal >= 499 || items.length === 0;
  const deliveryCharge = isFreeDelivery ? 0 : zoneInfo.baseFee;
  const expressCharge =
    items.length > 0 && deliverySpeed === 'EXPRESS' ? EXPRESS_FEE : 0;
  const deliverySavings = isFreeDelivery && items.length > 0 ? zoneInfo.baseFee : 0;

  const couponDiscount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const grandTotal = Math.max(
    0,
    itemsTotal - couponDiscount + deliveryCharge + expressCharge + handlingCharge
  );
  const totalSavings = itemSavings + deliverySavings + couponDiscount;

  const toggleInstruction = (title) => {
    setSelectedInstructions((prev) =>
      prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
    );
  };

  const formattedDeliveryInstruction = [
    ...selectedInstructions,
    ...(customDeliveryNote.trim() ? [`Note: ${customDeliveryNote.trim()}`] : []),
  ].join(', ');

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponCode.trim()) return;

    setCouponLoading(true);
    setCouponError('');

    try {
      const res = await API.post('/coupons/apply', {
        code: couponCode,
        itemsTotal,
      });
      setAppliedCoupon(res.data);
      setCouponError('');
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.message || 'Invalid coupon code');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  const handleSaveAddress = (e) => {
    e.preventDefault();
    if (!pinLookup.valid) {
      alert('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    const newEntry = {
      id: `addr_${Date.now()}`,
      label: addressLabel || 'Home',
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      pincode: customer.pincode.trim(),
    };

    const filtered = savedAddresses.filter(
      (a) => !(a.address === newEntry.address && a.pincode === newEntry.pincode)
    );
    const updatedList = [newEntry, ...filtered].slice(0, 5);
    setSavedAddresses(updatedList);
    try {
      localStorage.setItem(getAddressStorageKey(), JSON.stringify(updatedList));
    } catch (err) {}
    setShowAddressModal(false);
  };

  const handleSelectSavedAddress = (addr) => {
    setCustomer({
      name: addr.name,
      phone: addr.phone,
      address: addr.address,
      pincode: addr.pincode,
    });
    setShowAddressModal(false);
  };

  const handleDeleteSavedAddress = (id) => {
    const updated = savedAddresses.filter((a) => a.id !== id);
    setSavedAddresses(updated);
    try {
      localStorage.setItem(getAddressStorageKey(), JSON.stringify(updated));
    } catch (err) {}
  };

  const isAddressComplete =
    customer.name.trim() &&
    customer.phone.trim().length >= 10 &&
    customer.address.trim() &&
    customer.pincode.trim().length === 6 &&
    pinLookup.valid;

  const handlePlaceOrder = async () => {
    if (items.length === 0) return;

    if (!isAddressComplete) {
      setShowAddressModal(true);
      return;
    }

    setLoading(true);

    try {
      const orderPayload = {
        customer: {
          ...customer,
          cityState: pinLookup.cityState || zoneInfo.zoneName,
        },
        orderItems: items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.selectedVariant?.price || 0,
          weight: item.selectedVariant?.weight || 'Standard',
          image: item.images?.[0] || item.image || '',
          product: item._id,
        })),
        itemsPrice: itemsTotal,
        discountPrice: couponDiscount,
        shippingPrice: deliveryCharge,
        deliverySpeed,
        expressFee: expressCharge,
        totalPrice: grandTotal,
        paymentMethod,
        deliveryInstruction: formattedDeliveryInstruction || 'Standard delivery',
        gstinNumber: gstin,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
      };

      const orderSummaryText = items
        .map((i) => `${i.quantity}x ${i.name} (${i.selectedVariant?.weight})`)
        .join(', ');

      // CASH ON DELIVERY
      if (paymentMethod === 'Cash on Delivery (COD)') {
        const { data: createdOrder } = await API.post('/orders', orderPayload);
        setLastOrderDetails({
          id: createdOrder._id,
          items: orderSummaryText,
          total: createdOrder.totalPrice || grandTotal,
          paymentMethod,
          deliverySpeed,
          expectedDate: selectedDateObj.display,
          instruction: formattedDeliveryInstruction,
          customer: { ...customer },
        });
        setOrderSuccess(true);
        setAppliedCoupon(null);
        clearCart();
        setLoading(false);
        return;
      }

      // ONLINE PAYMENT VIA RAZORPAY
      const isSDKLoaded = await loadRazorpaySDK();
      if (!isSDKLoaded) {
        alert('Razorpay SDK failed to load. Please check your internet connection.');
        setLoading(false);
        return;
      }

      const { data: rzpOrder } = await API.post('/payment/create-order', {
        amount: grandTotal,
        orderItems: orderPayload.orderItems,
        couponCode: orderPayload.couponCode,
        pincode: customer.pincode,
        deliverySpeed,
      });

      const options = {
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'Chicken Pickle Store 🌶️',
        description:
          deliverySpeed === 'EXPRESS'
            ? 'Express Fast Delivery Pickle Order'
            : 'Authentic Homestyle Pickle Order',
        order_id: rzpOrder.id,
        prefill: {
          name: customer.name,
          contact: customer.phone,
        },
        theme: {
          color: '#991b1b',
        },
        handler: async function (response) {
          try {
            await API.post('/payment/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            const { data: createdOrder } = await API.post('/orders', {
              ...orderPayload,
              paymentResult: {
                id: response.razorpay_payment_id,
                status: 'COMPLETED',
              },
            });

            setLastOrderDetails({
              id: createdOrder._id,
              items: orderSummaryText,
              total: createdOrder.totalPrice || grandTotal,
              paymentMethod,
              deliverySpeed,
              expectedDate: selectedDateObj.display,
              instruction: formattedDeliveryInstruction,
              customer: { ...customer },
            });
            setOrderSuccess(true);
            setAppliedCoupon(null);
            clearCart();
          } catch (error) {
            alert('Payment verification failed. Please contact support.');
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      const paymentWindow = new window.Razorpay(options);
      paymentWindow.open();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to initiate checkout.');
      setLoading(false);
    }
  };

  const deliveryInstructions = [
    { id: 'door', title: 'Leave at door', desc: 'Drop at doorstep', icon: DoorOpen },
    { id: 'guard', title: 'Leave with guard', desc: 'Security desk', icon: ShieldCheck },
    { id: 'ring', title: 'Ring doorbell', desc: 'Press main bell', icon: Bell },
    { id: 'silent', title: 'Avoid calling', desc: 'Do not ring bell', icon: BellOff },
    { id: 'call', title: 'Call on arrival', desc: 'Call at main gate', icon: PhoneCall },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-amber-50 text-gray-900 h-full flex flex-col justify-between overflow-hidden shadow-2xl border-l border-amber-200">
        
        {/* Header */}
        <div className="p-4 bg-white border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-red-800 text-white flex items-center justify-center">
              <Package size={17} />
            </div>
            <div>
              <h2 className="font-black text-base tracking-wide text-gray-900">
                Your Cart ({items.length})
              </h2>
              <p className="text-[11px] text-gray-500">Fresh homestyle batch checkout</p>
            </div>
          </div>
          <button
            onClick={handleCloseDrawer}
            className="p-2 rounded-full bg-amber-100 text-red-900 hover:bg-amber-200 transition"
          >
            <X size={18} />
          </button>
        </div>

        {orderSuccess ? (
          <div className="flex-1 p-8 text-center flex flex-col items-center justify-center space-y-4 bg-white m-4 rounded-3xl border border-amber-200 shadow-sm">
            <CheckCircle2 size={64} className="text-emerald-600 animate-bounce" />
            <h3 className="text-2xl font-black text-gray-900">Order Placed Successfully!</h3>
            <p className="text-xs text-gray-600 max-w-xs leading-relaxed">
              Expected delivery by{' '}
              <span className="text-red-800 font-black">{lastOrderDetails?.expectedDate}</span>{' '}
              ({lastOrderDetails?.deliverySpeed === 'EXPRESS' ? 'Express Fast Delivery ⚡' : 'Standard Delivery'}).
            </p>

            <div className="flex flex-col w-full max-w-xs gap-2.5 pt-2">
              {lastOrderDetails && (
                <a
                  href={`https://wa.me/${
                    process.env.NEXT_PUBLIC_OWNER_WHATSAPP || '919876543210'
                  }?text=${encodeURIComponent(
                    `Hi Chicken Pickle Store! 🌶️ I just placed an order:\nOrder ID: #${lastOrderDetails.id
                      ?.slice(-6)
                      .toUpperCase()}\nItems: ${lastOrderDetails.items}\nSpeed: ${
                      lastOrderDetails.deliverySpeed === 'EXPRESS' ? 'Express Fast Delivery' : 'Standard Delivery'
                    }\nExpected By: ${lastOrderDetails.expectedDate}${
                      lastOrderDetails.instruction ? `\nInstructions: ${lastOrderDetails.instruction}` : ''
                    }\nTotal: ₹${lastOrderDetails.total} (${lastOrderDetails.paymentMethod})\nName: ${
                      lastOrderDetails.customer.name
                    } (${lastOrderDetails.customer.phone})\nAddress: ${
                      lastOrderDetails.customer.address
                    } - ${lastOrderDetails.customer.pincode}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#25D366] hover:bg-[#1ebe5d] text-white font-black px-6 py-3 rounded-2xl text-xs tracking-wider transition shadow-sm flex items-center justify-center gap-2"
                >
                  <MessageCircle size={16} />
                  <span>Send Order on WhatsApp</span>
                </a>
              )}

              <button
                onClick={() => {
                  setOrderSuccess(false);
                  setLastOrderDetails(null);
                  setIsCartOpen(false);
                  router.push('/track');
                }}
                className="bg-red-800 hover:bg-red-900 text-white font-bold px-6 py-3 rounded-2xl text-xs tracking-wider transition shadow-sm"
              >
                Track Order Live 🚚
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 p-8 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-red-800 flex items-center justify-center">
              <Package size={34} />
            </div>
            <h3 className="text-lg font-black text-gray-900">Your cart is empty</h3>
            <p className="text-xs text-gray-500">Add some delicious spicy pickles to get started!</p>
            <button
              onClick={handleCloseDrawer}
              className="mt-4 bg-red-800 hover:bg-red-900 text-white px-6 py-2.5 rounded-full font-bold text-xs transition"
            >
              Browse Catalog
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            
            {/* Delivery Address & Place Detection */}
            <div
              className={`bg-white p-4 rounded-2xl border shadow-sm flex items-center justify-between ${
                isAddressComplete ? 'border-amber-200' : 'border-red-400 bg-red-50/40'
              }`}
            >
              <div className="flex items-start gap-2.5 overflow-hidden">
                <MapPin size={18} className="text-red-800 mt-0.5 shrink-0" />
                <div className="overflow-hidden">
                  {isAddressComplete ? (
                    <>
                      <p className="text-xs font-bold text-gray-900">
                        Delivering to <span className="text-red-800">{customer.name}</span> ({customer.phone})
                      </p>
                      <p className="text-[11px] text-gray-600 truncate">
                        {customer.address} - <strong>{customer.pincode}</strong>{' '}
                        {pinLookup.cityState && (
                          <span className="text-emerald-700 font-semibold">({pinLookup.cityState})</span>
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-red-800">Delivery Address Required</p>
                      <p className="text-[11px] text-gray-600">Select or add a 6-digit PIN to see delivery date</p>
                    </>
                  )}
                </div>
              </div>

              <button
                onClick={() => setShowAddressModal(true)}
                className="text-xs font-extrabold text-red-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-xl shrink-0 ml-2 transition"
              >
                {isAddressComplete ? 'Change' : 'Select / Add'}
              </button>
            </div>

            {/* Delivery Speed & Place-Based Expected Date Selector */}
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar size={14} className="text-red-800" />
                  <span>Delivery Speed & Date</span>
                </h3>
                <span className="text-[10px] font-bold text-gray-500">
                  {pinLookup.cityState || zoneInfo.zoneName}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliverySpeed('STANDARD')}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                    deliverySpeed === 'STANDARD'
                      ? 'bg-red-50 border-red-800 shadow-sm'
                      : 'bg-amber-50/40 border-amber-200 hover:border-red-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-gray-900 flex items-center gap-1">
                      <Truck size={13} className="text-red-800" /> Standard
                    </span>
                    <span className="text-[11px] font-black text-emerald-700">
                      {isFreeDelivery ? 'FREE' : `₹${zoneInfo.baseFee}`}
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="text-[10px] text-gray-500 block">Expected by:</span>
                    <span className="text-[11px] font-extrabold text-gray-900">
                      {standardDateObj.display}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliverySpeed('EXPRESS')}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                    deliverySpeed === 'EXPRESS'
                      ? 'bg-amber-100/90 border-red-800 shadow-sm'
                      : 'bg-amber-50/40 border-amber-200 hover:border-red-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-red-900 flex items-center gap-1">
                      <Zap size={13} className="text-amber-600 fill-amber-500" /> Fast Express
                    </span>
                    <span className="text-[11px] font-black text-red-800">
                      +₹{EXPRESS_FEE}
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="text-[10px] text-gray-600 block">Priority arrival by:</span>
                    <span className="text-[11px] font-extrabold text-red-900">
                      {expressDateObj.display}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Cart Items WITH Product Images */}
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-gray-500 uppercase tracking-wider">Ordered Items</h3>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-[11px] font-bold text-red-700 hover:underline"
                >
                  Clear All
                </button>
              </div>
              {items.map((item) => {
                const thumbUrl = item.images?.[0] || item.image || '';
                return (
                  <div
                    key={`${item._id}-${item.selectedVariant?.weight}`}
                    className="flex items-center justify-between gap-3 text-xs py-2.5 border-b border-gray-100 last:border-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover border border-amber-200 bg-amber-50 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl border border-amber-200 bg-amber-100 text-red-800 flex items-center justify-center shrink-0">
                          <Package size={20} />
                        </div>
                      )}

                      <div className="space-y-0.5 min-w-0">
                        <p className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">
                          {item.name}
                        </p>
                        <p className="text-gray-500 text-[11px]">{item.selectedVariant?.weight} Jar</p>
                        <p className="font-black text-red-800">₹{item.selectedVariant?.price}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 bg-amber-100/80 px-3 py-1.5 rounded-xl border border-amber-200 shrink-0">
                      <button
                        onClick={() => updateQuantity(item._id, item.selectedVariant?.weight, item.quantity - 1)}
                        className="text-red-900 hover:text-black font-black px-1"
                      >
                        -
                      </button>
                      <span className="font-black text-gray-900 px-1">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item._id, item.selectedVariant?.weight, item.quantity + 1)}
                        className="text-red-900 hover:text-black font-black px-1"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Promo / Coupon Code Section */}
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <Tag size={14} className="text-red-800" /> Apply Coupon Code
                </h4>
              </div>

              {appliedCoupon ? (
                <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <p className="font-black text-emerald-800">{appliedCoupon.code} Applied ✅</p>
                    <p className="text-[10px] text-emerald-700">
                      You saved ₹{appliedCoupon.discountAmount} on this order!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="text-xs text-red-700 hover:underline font-bold px-2 py-1 bg-white rounded-lg border border-red-200"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter Code (e.g. SPICY50)"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="flex-1 text-xs p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 uppercase placeholder-gray-400 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                  <button
                    type="submit"
                    disabled={couponLoading}
                    className="bg-red-800 hover:bg-red-900 text-white font-bold text-xs px-4 rounded-xl transition disabled:opacity-50"
                  >
                    {couponLoading ? 'Checking...' : 'Apply'}
                  </button>
                </form>
              )}

              {couponError && (
                <p className="text-[11px] text-red-700 font-semibold pt-1">{couponError}</p>
              )}
            </div>

            {/* Bill Details */}
            <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-gray-900">Bill Details</h3>
                <span className="text-[10px] font-bold bg-amber-100 text-red-900 px-2.5 py-1 rounded-full">
                  By {selectedDateObj.display}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-gray-600">
                    <FileText size={14} className="text-gray-400" />
                    <span>Items total</span>
                    {itemSavings > 0 && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md ml-1">
                        Saved ₹{itemSavings}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 font-bold">
                    <span className="line-through text-gray-400">₹{itemsOriginalTotal}</span>
                    <span className="text-gray-900">₹{itemsTotal}</span>
                  </div>
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between items-center text-emerald-700 font-bold">
                    <span className="flex items-center gap-1.5">
                      <Tag size={14} />
                      <span>Coupon Discount ({appliedCoupon.code})</span>
                    </span>
                    <span>-₹{couponDiscount}</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-gray-600">
                    <Truck size={14} className="text-gray-400" />
                    <span>
                      Base Delivery ({customer.pincode.length === 6 ? zoneInfo.zoneName : 'Zone'})
                    </span>
                  </span>
                  <div className="flex items-center gap-2 font-bold">
                    <span className="line-through text-gray-400">₹{zoneInfo.baseFee}</span>
                    <span className="text-emerald-700 font-extrabold">
                      {isFreeDelivery ? 'FREE' : `₹${deliveryCharge}`}
                    </span>
                  </div>
                </div>

                {deliverySpeed === 'EXPRESS' && (
                  <div className="flex justify-between items-center text-red-800 font-bold">
                    <span className="flex items-center gap-1.5">
                      <Zap size={14} className="text-amber-600 fill-amber-500" />
                      <span>Fast Express Delivery Charge</span>
                    </span>
                    <span>+₹{expressCharge}</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-gray-600">
                    <Package size={14} className="text-gray-400" />
                    <span>Handling charge</span>
                  </span>
                  <span className="font-bold text-gray-900">₹{handlingCharge}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-dashed border-gray-200 flex justify-between items-center text-base font-black">
                <span className="text-gray-900">Grand Total</span>
                <span className="text-red-800 text-lg">₹{grandTotal}</span>
              </div>

              {totalSavings > 0 && (
                <div className="bg-emerald-50 text-emerald-900 p-3.5 rounded-xl border border-emerald-200 flex justify-between items-center mt-2">
                  <div>
                    <p className="font-black text-xs text-emerald-900">Your Total Savings</p>
                    <p className="text-[11px] text-emerald-700">
                      Includes ₹{deliverySavings + couponDiscount} saved via free standard shipping & coupons
                    </p>
                  </div>
                  <span className="font-black text-base text-emerald-800">₹{totalSavings}</span>
                </div>
              )}
            </div>

            {/* Add GSTIN */}
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm space-y-2">
              <button
                onClick={() => setShowGstinInput(!showGstinInput)}
                className="w-full flex items-center justify-between text-left"
              >
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Add GSTIN (Optional)</h4>
                  <p className="text-[11px] text-gray-500">Claim GST input credit on business orders</p>
                </div>
                <ChevronRight
                  size={18}
                  className={`text-gray-400 transition-transform ${showGstinInput ? 'rotate-90' : ''}`}
                />
              </button>

              {showGstinInput && (
                <div className="pt-2">
                  <input
                    type="text"
                    placeholder="Enter 15-digit GSTIN (e.g., 36AAAAA0000A1Z5)"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full text-xs p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 placeholder-gray-400 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
              )}
            </div>

            {/* Multi-Select Delivery Instructions Checkboxes + Custom Note */}
            <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider">
                  Delivery Instructions
                </h3>
                <span className="text-[10px] font-bold text-gray-400">
                  Select one or more
                </span>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                {deliveryInstructions.map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedInstructions.includes(item.title);

                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => toggleInstruction(item.title)}
                      className={`min-w-[115px] max-w-[125px] p-3 rounded-2xl border text-left transition flex flex-col justify-between shrink-0 h-24 relative ${
                        isSelected
                          ? 'bg-red-50 border-red-800 shadow-sm'
                          : 'bg-amber-50/40 border-amber-200 hover:border-red-300'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <Icon size={16} className={isSelected ? 'text-red-800' : 'text-gray-500'} />
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            isSelected
                              ? 'bg-red-800 border-red-800'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check size={10} className="text-white stroke-[3]" />}
                        </div>
                      </div>

                      <div>
                        <p className={`text-[11px] font-bold leading-tight ${isSelected ? 'text-red-900' : 'text-gray-800'}`}>
                          {item.title}
                        </p>
                        <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1">{item.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                placeholder="Optional note for rider (e.g. Flat 302, Call on WhatsApp)..."
                value={customDeliveryNote}
                onChange={(e) => setCustomDeliveryNote(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-800"
              />
            </div>
          </div>
        )}

        {/* Sticky Checkout Footer */}
        {!orderSuccess && items.length > 0 && (
          <div className="bg-white p-4 border-t border-amber-200 space-y-3 shadow-inner">
            <div className="flex justify-between items-center text-xs px-1">
              <button
                onClick={() => setShowPaymentMenu(!showPaymentMenu)}
                className="flex items-center gap-1.5 text-gray-800 font-bold hover:text-red-800 transition"
              >
                <div className="w-5 h-5 bg-red-800 text-white rounded flex items-center justify-center text-[10px] font-black">
                  ₹
                </div>
                <span>PAY USING</span>
                <ChevronUp size={14} className={`transition-transform ${showPaymentMenu ? 'rotate-180' : ''}`} />
              </button>

              <span className="font-extrabold text-red-800">{paymentMethod}</span>
            </div>

            {showPaymentMenu && (
              <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 space-y-1.5 text-xs">
                {['Razorpay (Cards / UPI / NetBanking)', 'Cash on Delivery (COD)'].map((method) => (
                  <button
                    key={method}
                    onClick={() => {
                      setPaymentMethod(method);
                      setShowPaymentMenu(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg font-bold flex justify-between items-center transition ${
                      paymentMethod === method
                        ? 'bg-red-800 text-white'
                        : 'text-gray-800 hover:bg-amber-100'
                    }`}
                  >
                    <span>{method}</span>
                    {paymentMethod === method && <Check size={14} className="text-white" />}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={handlePlaceOrder}
              disabled={loading}
              className="w-full bg-red-800 hover:bg-red-900 text-white font-black py-3.5 px-5 rounded-2xl flex items-center justify-between transition shadow-md disabled:opacity-50"
            >
              <div className="text-left leading-tight">
                <span className="text-base block">₹{grandTotal}</span>
                <span className="text-[10px] uppercase font-bold text-amber-200 tracking-wider">TOTAL</span>
              </div>

              <div className="flex items-center gap-1 text-sm sm:text-base tracking-wide">
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {!isAddressComplete
                        ? 'Add Delivery Address'
                        : paymentMethod.includes('Razorpay')
                        ? 'Pay & Place Order'
                        : 'Place Order'}
                    </span>
                    <ChevronRight size={20} className="stroke-[3]" />
                  </>
                )}
              </div>
            </button>
          </div>
        )}

        {/* MULTIPLE SAVED ADDRESSES & LIVE PIN LOOKUP MODAL */}
        {showAddressModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-6 rounded-3xl max-w-sm w-full space-y-4 border border-amber-200 text-gray-900 shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg text-gray-900">Delivery Addresses</h3>
                <button
                  type="button"
                  onClick={() => setShowAddressModal(false)}
                  className="p-1 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800"
                >
                  <X size={18} />
                </button>
              </div>

              {savedAddresses.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-gray-500 uppercase block">
                    Saved Addresses (Tap to Select)
                  </span>
                  {savedAddresses.map((addr) => {
                    const isSelected =
                      customer.address === addr.address && customer.pincode === addr.pincode;
                    return (
                      <div
                        key={addr.id}
                        onClick={() => handleSelectSavedAddress(addr)}
                        className={`p-3 rounded-2xl border cursor-pointer transition flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-red-50 border-red-800'
                            : 'bg-amber-50/40 border-amber-200 hover:border-red-400'
                        }`}
                      >
                        <div className="text-xs space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="bg-red-800 text-white text-[10px] font-black px-2 py-0.5 rounded">
                              {addr.label}
                            </span>
                            <span className="font-bold text-gray-900">{addr.name}</span>
                          </div>
                          <p className="text-[11px] text-gray-700">
                            {addr.address} - <strong>{addr.pincode}</strong>
                          </p>
                          <p className="text-[10px] text-gray-500">{addr.phone}</p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSavedAddress(addr.id);
                          }}
                          className="text-gray-400 hover:text-red-700 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleSaveAddress} className="space-y-3 text-xs pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-gray-800 flex items-center gap-1">
                    <Plus size={13} className="text-red-800" /> Save New Address
                  </span>
                  <div className="flex gap-1">
                    {['Home', 'Office', 'Other'].map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddressLabel(lbl)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                          addressLabel === lbl
                            ? 'bg-red-800 text-white'
                            : 'bg-amber-100 text-red-900 hover:bg-amber-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-gray-700 font-bold block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter recipient name"
                    value={customer.name}
                    onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
                <div>
                  <label className="text-gray-700 font-bold block mb-1">10-Digit Phone Number *</label>
                  <input
                    type="tel"
                    required
                    pattern="[0-9]{10}"
                    placeholder="9876543210"
                    value={customer.phone}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
                <div>
                  <label className="text-gray-700 font-bold block mb-1">Full Delivery Address *</label>
                  <textarea
                    rows="2"
                    required
                    placeholder="Flat/House No., Street, Landmark, City"
                    value={customer.address}
                    onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                </div>
                <div>
                  <label className="text-gray-700 font-bold block mb-1">6-Digit PIN Code *</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    pattern="[0-9]{6}"
                    placeholder="500001"
                    value={customer.pincode}
                    onChange={(e) => setCustomer({ ...customer, pincode: e.target.value.replace(/\D/g, '') })}
                    className="w-full p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 text-gray-900 font-mono focus:outline-none focus:ring-2 focus:ring-red-800"
                  />
                  {pinLookup.checking && (
                    <p className="text-[11px] text-amber-700 mt-1">Verifying PIN code...</p>
                  )}
                  {!pinLookup.checking && pinLookup.error && (
                    <p className="text-[11px] text-red-700 font-bold mt-1">{pinLookup.error}</p>
                  )}
                  {!pinLookup.checking && pinLookup.valid && pinLookup.cityState && (
                    <p className="text-[11px] text-emerald-700 font-bold mt-1">
                      📍 {pinLookup.cityState} • Standard by {standardDateObj.display} | Express by {expressDateObj.display}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!pinLookup.valid || pinLookup.checking}
                  className="w-full bg-red-800 hover:bg-red-900 text-white font-bold py-2.5 rounded-xl text-xs transition disabled:opacity-50"
                >
                  Save & Use This Address
                </button>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default CartDrawer;