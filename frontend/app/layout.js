// frontend/app/layout.js
import './globals.css';
import { CartProvider } from '../context/CartContext';
import Footer from '../components/Footer';
import WhatsAppButton from '../components/WhatsAppButton';
import CustomerCareChat from '../components/CustomerCareChat';

export const metadata = {
  title: 'Chicken Pickle Store | Authentic Homestyle Non-Veg Pickles',
  description:
    'Fresh, preservative-free homestyle chicken pickles slow-cooked with cold-pressed groundnut oil and Guntur spices. Free delivery above ₹499.',
  openGraph: {
    title: 'Chicken Pickle Store 🌶️ | Authentic Homestyle Pickles',
    description:
      'Small-batch boneless & bone-in chicken pickles delivered across India. Order 250g, 500g, or 1kg jars online.',
    type: 'website',
    locale: 'en_IN',
    siteName: 'Chicken Pickle Store',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-amber-50 text-gray-900 antialiased">
        <CartProvider>
          <div className="flex-1">{children}</div>
          <Footer />
          <CustomerCareChat />
          <WhatsAppButton />
        </CartProvider>
      </body>
    </html>
  );
}