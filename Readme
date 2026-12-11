<div align="center">

# 🌶️ Chicken Pickle Store — Full-Stack D2C E-Commerce Platform

**Authentic, preservative-free homestyle chicken pickles delivered across India.**  
Built with **Next.js, React, Node.js, Express, MongoDB, Socket.io & Razorpay**

![Next.js](https://img.shields.io/badge/Next.js-14+-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18+-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-Realtime-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-Payments-02042B?style=for-the-badge&logo=razorpay&logoColor=3395FF)

</div>

---

## ✨ Key Features

### 🛒 Customer Storefront & Shopping Experience
- **Smart Catalog & Filtering:** Browse varieties (*Boneless, Gongura, Garlic, Bone-In*) with instant search, spice-level filters (`Mild`, `Medium`, `Spicy`, `Extra Fiery`), price sorting, and a personal **Wishlist**.
- **Dynamic Jar Sizes & Live Stock:** Switch between **250g, 500g, and 1kg** variants with automatic discount percentage badges, low-stock alerts (*"Only X jars left!"*), and out-of-stock protection.
- **Product Details & Recommendations:** Verified-purchase star ratings, customer reviews, one-click link sharing, and *"You May Also Like"* recommendations.
- **Slide-Over Cart Drawer:** Per-user persistent cart, promo coupon engine (flat ₹ or % off), GSTIN input for B2B tax credit, delivery instructions, and **Multiple Saved Addresses** (`Home`, `Office`, `Other`).
- **Auto PIN-Code Lookup & Zone Shipping:** Live Indian PIN verification via India Post (`api.postalpincode.in`) with automatic city/state detection, zone-wise shipping fees, and **Free Delivery on orders ₹499+**.

### 🛡️ Indian Food Safety (FSSAI) & Legal Compliance
- **Mandatory Food Labelling:** Non-Veg indicator, FSSAI registration number, full ingredients list, nutritional facts per 100g, allergen advice, and storage instructions.
- **Batch & Expiry Traceability:** Tracks active **Batch Code**, **Manufacturing Date (MFG)**, and **Best Before / Expiry Date** on every product.
- **E-Commerce Compliance Pages:** Dedicated `/policies` (Shipping, Cancellation & Refunds, Privacy Policy under DPDP Act 2023, Terms & Conditions, and Grievance Officer details) and `/support` (FAQ accordion + instant WhatsApp ticket form).

### 💳 Payments, Real-Time Tracking & Invoices
- **Razorpay & COD Checkout:** Supports UPI (GPay, PhonePe, Paytm), Debit/Credit Cards, and NetBanking with server-side amount verification (`HMAC SHA256`), plus **Cash on Delivery (COD)**.
- **Real-Time Order Sync (`Socket.io`):** Live order status updates (`Preparing Batch` → `Packed` → `Out for Delivery` → `Delivered`) with timestamps and direct courier tracking links (DTDC, India Post, Delhivery, BlueDart) on `/track`.
- **Printable / PDF GST Tax Invoice:** Itemised A4 invoice (`/invoice/[id]`) with HSN code (`1602`), GST breakup, customer GSTIN, and one-click **Print / Save as PDF**.
- **Customer Account & Self-Service:** Secure registration/login (`bcrypt` + `JWT`), email OTP **Forgot Password** reset, order history (`/orders`), one-click **Reorder**, and self-cancellation (with automatic stock restoration) prior to packing.

### 📊 Owner Admin Control Center (`/admin`)
- **Protected Owner Access:** Role-based access control (`requireAdmin`) secured with a secret owner registration code (`ADMIN_SECRET`).
- **Real-Time Live Order Chime:** Instant Web Audio notification chime and live banner alert whenever a new order arrives.
- **KPI Dashboard & CSV Export:** Live metrics for **Gross Revenue**, **Pending Dispatch**, **Delivered Orders**, and **Low Stock Alerts**, plus one-click **CSV Export** for GST accounting.
- **Catalog, Batch & Fulfillment Management:** Direct photo upload (Cloudinary CDN or client-side JPEG compression), 250g/500g/1kg inventory control, batch/expiry updates, courier tracking assignment, payment collection status (`PENDING`, `PAID`, `REFUNDED`), and coupon CRUD.

---

## 🛠️ Tech Stack

| Layer | Technologies | Role in Architecture |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, Tailwind CSS, Lucide Icons | Responsive storefront UI, SSR/CSR routing, print-ready GST invoices |
| **Client Networking** | Axios, `socket.io-client` | Role-aware JWT interceptors & real-time WebSocket status sync |
| **Backend** | Node.js, Express.js, `socket.io` | REST APIs, atomic inventory updates & live order broadcasting |
| **Database** | MongoDB, Mongoose ODM | Cloud data persistence for users, products, orders, coupons & reviews |
| **Security & Auth** | JSON Web Tokens (`JWT`), `bcryptjs` | Password hashing, protected admin routes & OTP password recovery |
| **External Services** | Razorpay SDK, Cloudinary, Nodemailer, India Post API | Payments, image hosting, transactional emails & PIN verification |
| **Hosting** | Vercel, Render, MongoDB Atlas | Zero-downtime cloud deployment for frontend, API & database |

---

## 📁 Project Structure

<details>
<summary><b>Click to expand full folder & file tree</b></summary>

```text
chicken-pickle-store/
├── backend/
│   ├── models/
│   │   ├── Coupon.js              # Promo code rules & minimum order values
│   │   ├── Order.js               # Orders, zone shipping, payment status & status history
│   │   ├── Product.js             # Variants (250g/500g/1kg), stock, FSSAI & batch dates
│   │   ├── Review.js              # Star ratings & verified purchase reviews
│   │   └── User.js                # Customer/Admin accounts & password reset OTPs
│   ├── routes/
│   │   ├── authRoutes.js          # Register, Login, Profile, Forgot/Reset Password
│   │   ├── couponRoutes.js        # Coupon validation & Admin CRUD
│   │   ├── orderRoutes.js         # Order placement, atomic stock deduction, tracking & invoices
│   │   ├── paymentRoutes.js       # Razorpay order creation & HMAC signature verification
│   │   ├── productRoutes.js       # Product catalog, batch tracking & Admin CRUD
│   │   └── reviewRoutes.js        # Verified purchase review submission & moderation
│   ├── utils/
│   │   └── mailer.js              # Nodemailer SMTP email helper with console fallback
│   ├── server.js                  # Express + HTTP + Socket.io server & health check
│   └── package.json
│
└── frontend/
    ├── app/
    │   ├── admin/
    │   │   ├── login/page.js      # Owner portal login & registration
    │   │   └── page.js            # Admin Control Center (Orders, Products, Coupons, CSV)
    │   ├── invoice/[id]/page.js   # Printable / PDF GST Tax Invoice
    │   ├── login/page.js          # Customer Sign In, Register & Forgot Password
    │   ├── orders/page.js         # Customer order history, cancel & reorder
    │   ├── policies/page.js       # Shipping, Refund, Privacy, Terms & FSSAI disclosures
    │   ├── product/[slug]/page.js # Product details, batch dates, reviews & recommendations
    │   ├── support/page.js        # FAQs & WhatsApp support ticket form
    │   ├── track/page.js          # Real-time order tracking & courier links
    │   ├── layout.js              # Root layout with CartProvider, Footer & WhatsAppButton
    │   └── page.js                # Storefront homepage
    ├── components/
    │   ├── CartDrawer.js          # Slide-over cart, coupons, saved addresses & Razorpay/COD
    │   ├── Footer.js              # Storefront footer with legal & FSSAI links
    │   └── WhatsAppButton.js      # Floating WhatsApp customer chat button
    ├── context/
    │   └── CartContext.js         # Per-user persistent shopping cart state
    ├── lib/
    │   ├── api.js                 # Axios instance with role-aware JWT interceptor
    │   └── socket.js              # Singleton Socket.io client
    └── package.json
```

</details>

---

## 🚀 Installation & Local Setup

### Prerequisites
- **Node.js** (`v18.0` or higher) & **npm**
- **MongoDB** (Local Community Server or a free **MongoDB Atlas** cluster)

### 1. Clone the Repository
```bash
git clone [https://github.com/Shravani-77287/chicken_pickle_store.git](https://github.com/Shravani-77287/chicken_pickle_store.git)
cd chicken_pickle_store
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

### 4. Configure Environment Variables

Create `backend/.env`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/chicken_pickle_store
JWT_SECRET=your_super_secret_jwt_key
ADMIN_SECRET=your_owner_registration_secret
FRONTEND_URL=http://localhost:3000

# Optional: Razorpay Keys (runs in mock mode if omitted)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_secret

# Optional: Nodemailer SMTP for Order & OTP Emails
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_16_char_app_password
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_OWNER_WHATSAPP=919876543210

# Optional: Cloudinary Free Tier for Product Image Uploads
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset
```

---

## ▶️ Running the Project

Open **two separate terminals** in the project root and run the servers concurrently:

### Terminal 1 — Start Backend API & Socket.io Server
```bash
cd backend
node server.js
```
> Runs on `http://localhost:5000` (Health Check: `http://localhost:5000/api/health`).

### Terminal 2 — Start Next.js Frontend
```bash
cd frontend
npm run dev
```
> Storefront runs on `http://localhost:3000` | Owner Admin Portal: `http://localhost:3000/admin/login`.

---

## 🔌 Core API Endpoints

| Module | Method & Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public | Server & MongoDB connection health check |
| **Auth** | `POST /api/auth/register` | Public | Register customer or owner (with `adminSecret`) |
| **Auth** | `POST /api/auth/login` | Public | Authenticate user and return signed JWT |
| **Auth** | `POST /api/auth/forgot-password` | Public | Send 6-digit password reset OTP to email |
| **Products** | `GET /api/products` | Public | Fetch all pickle varieties, prices, stock & batch info |
| **Products** | `POST / PUT / DELETE /api/products` | Admin | Create, edit, or delete pickle varieties & stock |
| **Orders** | `POST /api/orders` | Public | Place order, validate stock & emit live Socket event |
| **Orders** | `GET /api/orders/my-orders` | Customer | Fetch logged-in customer's order history |
| **Orders** | `GET /api/orders/track/:identifier` | Public | Track live order status by phone number or Order ID |
| **Orders** | `GET /api/orders/invoice/:id` | Public | Retrieve order data for printable GST tax invoice |
| **Orders** | `PUT /api/orders/:id/status` | Admin | Update fulfillment status, payment status & courier AWB |
| **Payment** | `POST /api/payment/create-order` | Public | Create server-verified Razorpay payment order |
| **Payment** | `POST /api/payment/verify` | Public | Verify Razorpay `HMAC SHA256` payment signature |
| **Coupons** | `POST /api/coupons/apply` | Public | Validate promo code and calculate cart discount |

---

## ☁️ Production Deployment

| Step | Platform | Configuration |
| :--- | :--- | :--- |
| **1. Cloud Database** | **MongoDB Atlas** | Create a free `M0` cluster, add a DB user, allow IP `0.0.0.0/0`, and copy `MONGO_URI`. |
| **2. Backend API** | **Render** | Deploy `backend/` (`Build: npm install`, `Start: node server.js`) with production env vars. |
| **3. Frontend App** | **Vercel** | Deploy `frontend/` with `NEXT_PUBLIC_API_URL` pointing to your Render `/api` URL. |

---

## 👩‍💻 Developer & Contact

**Vishwanadhula Shravani** — *Full-Stack MERN & Next.js Developer*

| Platform | Link / Handle |
| :--- | :--- |
| **Email** | [vishwanadhulashravani3@gmail.com](mailto:vishwanadhulashravani3@gmail.com) |
| **LinkedIn** | [linkedin.com/in/shravanivishwanadhula](https://www.linkedin.com/in/shravanivishwanadhula) |
| **GitHub** | [github.com/Shravani-77287](https://github.com/Shravani-77287) |
| **Portfolio** | [your-portfolio-url.com](https://your-portfolio-url.com) |
