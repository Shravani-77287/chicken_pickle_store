// frontend/components/CustomerCareChat.js
'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import API from '../lib/api';
import {
  Headphones,
  X,
  Send,
  Sparkles,
  MessageCircle,
  FileText,
  Truck,
} from 'lucide-react';

const QUICK_PROMPTS = [
  '📦 Track my order',
  '🚚 Delivery & Express charges',
  '🌶️ Spice levels & shelf life',
  '🔄 Cancel or refund rules',
  '🎉 Bulk / party orders',
];

const formatDateLabel = (dateStr) => {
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

export default function CustomerCareChat() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome-1',
      sender: 'bot',
      text: 'Namaste! 🌶️ Welcome to Chicken Pickle Store Customer Care. Ask me anything about our pickles, delivery dates, or type your 10-digit phone number to check your live order status!',
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen]);

  // Hide customer care widget on Owner Admin pages
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const whatsappNumber = process.env.NEXT_PUBLIC_OWNER_WHATSAPP || '919876543210';

  const appendBotReply = (replyObj) => {
    setIsTyping(true);
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          ...replyObj,
        },
      ]);
      setIsTyping(false);
    }, 350);
  };

  const generateAutomaticResponse = async (rawText) => {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    // 1. Detect 10-digit Indian phone number or 24-character MongoDB Order ID for live lookup
    const phoneMatch = text.match(/\b[6-9]\d{9}\b/);
    const fullIdMatch = text.match(/\b[a-f0-9]{24}\b/i);
    const identifier = phoneMatch?.[0] || fullIdMatch?.[0];

    if (identifier) {
      setIsTyping(true);
      try {
        const res = await API.get(`/orders/track/${identifier}`);
        const foundOrders = Array.isArray(res.data) ? res.data : [];

        if (foundOrders.length > 0) {
          const latest = foundOrders[0];
          const shortId = latest._id.slice(-6).toUpperCase();
          const itemsSummary = (latest.orderItems || [])
            .map((i) => `${i.quantity}x ${i.name} (${i.weight})`)
            .join(', ');

          const deliveryLine =
            latest.status !== 'Cancelled' && latest.estimatedDeliveryDate
              ? `\n📅 Expected Delivery: ${formatDateLabel(latest.estimatedDeliveryDate)}`
              : '';

          const courierLine = latest.trackingId
            ? `\n🚚 Courier: ${latest.courierPartner || 'Partner'} (${latest.trackingId})`
            : '';

          setMessages((prev) => [
            ...prev,
            {
              id: `bot-${Date.now()}`,
              sender: 'bot',
              text: `Here is your latest order (#${shortId}):\n• Status: ${latest.status}\n• Items: ${itemsSummary}\n• Total: ₹${latest.totalPrice} (${latest.paymentMethod} - ${latest.paymentStatus})${deliveryLine}${courierLine}`,
              orderId: latest._id,
              showWhatsapp: true,
              time: new Date().toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ]);
          setIsTyping(false);
          return;
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text: `I couldn't find any orders linked to "${identifier}". Please double-check the 10-digit mobile number used at checkout, or message our team on WhatsApp.`,
            showWhatsapp: true,
            time: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
        setIsTyping(false);
        return;
      }
    }

    // 2. Greetings
    if (/^(hi|hello|hey|namaste|good morning|good evening|hii+)\b/i.test(lower)) {
      appendBotReply({
        text: 'Hello! 👋 How can I help you today? You can ask about pickle varieties, delivery charges, shelf life, or enter your 10-digit mobile number to track an order.',
      });
      return;
    }

    // 3. Track Order Intent (without number yet)
    if (lower.includes('track') || lower.includes('where is my order') || lower.includes('order status')) {
      appendBotReply({
        text: 'I can check your order right here! Please type your 10-digit registered mobile number (for example: 9876543210).',
      });
      return;
    }

    // 4. Delivery, Shipping Zones & Fast Express Option
    if (
      lower.includes('deliver') ||
      lower.includes('shipping') ||
      lower.includes('express') ||
      lower.includes('fast') ||
      lower.includes('charge') ||
      lower.includes('pincode') ||
      lower.includes('days')
    ) {
      appendBotReply({
        text: '🚚 Delivery & Speed Info:\n• Standard Delivery is FREE on orders ₹499+ (otherwise ₹30 in Telangana/AP, ₹50 in Metro cities, ₹70 Rest of India).\n• Fast Express Delivery ⚡ is available at checkout for +₹60 extra for priority dispatch.\n• Enter your 6-digit PIN in the Cart to see your exact delivery date!',
      });
      return;
    }

    // 5. Pickle Varieties, Prices, Spice Levels & Shelf Life
    if (
      lower.includes('pickle') ||
      lower.includes('menu') ||
      lower.includes('price') ||
      lower.includes('spice') ||
      lower.includes('shelf') ||
      lower.includes('fresh') ||
      lower.includes('fridge') ||
      lower.includes('ingredients') ||
      lower.includes('preservative')
    ) {
      try {
        const prodRes = await API.get('/products');
        const list = Array.isArray(prodRes.data) ? prodRes.data : [];
        const namesLine =
          list.length > 0
            ? `\n\n🍲 Available Today: ${list
                .slice(0, 4)
                .map((p) => `${p.name} (from ₹${p.variants?.[0]?.price || 299})`)
                .join(' • ')}`
            : '';

        appendBotReply({
          text: `🌶️ Freshness & Spice Guide:\n• Cooked in small batches with cold-pressed groundnut oil & Guntur chillies (zero artificial preservatives).\n• Spice options: Mild, Medium, Spicy & Extra Fiery.\n• Shelf life: 4 months at room temperature (keep oil layer above pieces and always use a dry spoon).${namesLine}`,
        });
      } catch (e) {
        appendBotReply({
          text: '🌶️ All our chicken pickles are freshly prepared with cold-pressed groundnut oil and zero artificial preservatives. They stay fresh for up to 4 months when stored in a cool, dry place using a clean, dry spoon.',
        });
      }
      return;
    }

    // 6. Payment & Coupons
    if (
      lower.includes('pay') ||
      lower.includes('cod') ||
      lower.includes('cash') ||
      lower.includes('upi') ||
      lower.includes('razorpay') ||
      lower.includes('coupon') ||
      lower.includes('discount') ||
      lower.includes('offer')
    ) {
      appendBotReply({
        text: '💳 Payments & Offers:\n• We accept UPI, Debit/Credit Cards, NetBanking (via Razorpay) as well as Cash on Delivery (COD).\n• Have a promo code? Enter it in the "Apply Coupon Code" box inside your Cart before checkout!',
      });
      return;
    }

    // 7. Cancellation, Refund & Damaged Jar Policy
    if (
      lower.includes('cancel') ||
      lower.includes('refund') ||
      lower.includes('return') ||
      lower.includes('damage') ||
      lower.includes('broken') ||
      lower.includes('leak')
    ) {
      appendBotReply({
        text: '🔄 Cancellation & Refund Policy:\n• You can self-cancel any order from "My Orders" while it is in "Preparing Batch" status for an automatic refund.\n• Once packed/dispatched, cancellations are closed.\n• If a jar arrives damaged or leaking, share an unboxing video within 24 hours on WhatsApp for a free replacement or refund.',
        showWhatsapp: true,
      });
      return;
    }

    // 8. Bulk / Party / Wedding Orders
    if (lower.includes('bulk') || lower.includes('party') || lower.includes('wedding') || lower.includes('wholesale')) {
      appendBotReply({
        text: '🎉 We love catering for family functions, hostels, and corporate gifting! Tap below to message the store owner directly on WhatsApp for custom 2kg–10kg bulk pricing.',
        showWhatsapp: true,
      });
      return;
    }

    // 9. Thanks / Goodbye
    if (lower.includes('thank') || lower.includes('bye') || lower.includes('ok')) {
      appendBotReply({
        text: 'You are most welcome! 😊 Enjoy your delicious homestyle chicken pickle. Ping me anytime if you need help!',
      });
      return;
    }

    // 10. Friendly Fallback + WhatsApp Human Handoff
    appendBotReply({
      text: 'I want to make sure you get the exact answer! You can ask me about order tracking (just type your 10-digit mobile number), delivery dates, spice levels, or connect directly with our store owner on WhatsApp below.',
      showWhatsapp: true,
    });
  };

  const handleSendMessage = async (customText) => {
    const messageText = (customText ?? input).trim();
    if (!messageText) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: messageText,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');

    await generateAutomaticResponse(messageText);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSendMessage();
  };

  return (
    <>
      {/* Floating Customer Care Launcher Button (Positioned cleanly above WhatsApp button) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Automatic Customer Care"
          className="fixed bottom-20 right-5 z-40 bg-red-800 hover:bg-red-900 text-white px-4 py-3 rounded-full shadow-lg border border-amber-300/40 flex items-center gap-2 transition hover:scale-105"
        >
          <Headphones size={18} className="text-amber-300" />
          <span className="text-xs font-black tracking-wide">Need Help?</span>
        </button>
      )}

      {/* Conversational Customer Care Window */}
      {isOpen && (
        <div className="fixed bottom-5 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] max-w-sm bg-amber-50 rounded-3xl shadow-2xl border border-amber-300 overflow-hidden flex flex-col max-h-[82vh] animate-in fade-in slide-in-from-bottom-4 duration-200">
          
          {/* Header */}
          <div className="bg-gradient-to-r from-red-900 to-red-800 text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-amber-300 text-red-950 flex items-center justify-center font-black shadow-sm">
                <Headphones size={18} />
              </div>
              <div>
                <h3 className="font-black text-sm leading-tight flex items-center gap-1.5">
                  <span>Pickle Care Assistant</span>
                  <Sparkles size={13} className="text-amber-300" />
                </h3>
                <p className="text-[10px] text-emerald-300 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Online • Instant Replies
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition"
            >
              <X size={16} />
            </button>
          </div>

          {/* Conversation Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] max-h-[360px]">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-sm ${
                      isUser
                        ? 'bg-red-800 text-white rounded-br-sm font-medium'
                        : 'bg-white text-gray-800 border border-amber-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}

                    {/* Direct Order & Invoice Links if Live Order Found */}
                    {msg.orderId && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-gray-100">
                        <Link
                          href="/track"
                          onClick={() => setIsOpen(false)}
                          className="bg-amber-100 hover:bg-amber-200 text-red-900 font-bold text-[10px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition"
                        >
                          <Truck size={11} />
                          <span>Live Tracker</span>
                        </Link>
                        <Link
                          href={`/invoice/${msg.orderId}`}
                          onClick={() => setIsOpen(false)}
                          className="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-[10px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition"
                        >
                          <FileText size={11} />
                          <span>GST Invoice</span>
                        </Link>
                      </div>
                    )}

                    {/* Direct WhatsApp Owner Handoff */}
                    {msg.showWhatsapp && (
                      <div className="mt-2.5 pt-2 border-t border-gray-100">
                        <a
                          href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                            'Hi Chicken Pickle Store! 🌶️ I need assistance with my order.'
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-[#25D366] hover:bg-[#1ebe5d] text-white font-black text-[11px] px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 transition shadow-sm"
                        >
                          <MessageCircle size={13} />
                          <span>Chat with Owner on WhatsApp</span>
                        </a>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-gray-400 mt-1 px-1">{msg.time}</span>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex items-start">
                <div className="bg-white border border-amber-200 rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs text-gray-500 font-bold animate-pulse">
                  Typing...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick-Tap Conversation Chips */}
          <div className="px-3 py-2 bg-white/80 border-t border-amber-200 flex gap-1.5 overflow-x-auto scrollbar-none">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                className="text-[11px] font-bold bg-amber-100/90 hover:bg-amber-200 text-red-950 px-3 py-1.5 rounded-full whitespace-nowrap transition shrink-0"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-amber-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or type 10-digit phone..."
              className="flex-1 text-xs p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-800"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="bg-red-800 hover:bg-red-900 text-white p-2.5 rounded-xl transition disabled:opacity-40 shrink-0"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}