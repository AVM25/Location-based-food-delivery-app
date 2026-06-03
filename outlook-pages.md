# Customer Frontend — Page Reference

> Complete sitemap for the customer-facing Next.js app (`apps/customer`).
> Badges: `[new]` = recommended addition · `[existing]` = already covered in architecture doc

---

## Table of Contents

1. [Public / Marketing](#1-public--marketing)
2. [Auth](#2-auth)
3. [Core App](#3-core-app-authenticated)
4. [Profile](#4-profile-authenticated)
5. [Loyalty & Offers](#5-loyalty--offers)
6. [Legal & Support](#6-legal--support)
7. [Route Summary](#7-route-summary)

---

## 1. Public / Marketing

### Home / Landing `[new]`
**Route:** `/`

The first page every visitor sees. Converts visitors into signups and communicates what the app does within 5 seconds.

**Sections:**
- Hero with location search bar — user types their city/area, redirects to `/restaurants?lat=&lng=`
- How it works — 3-step visual (Browse → Order → Track)
- Cuisine category grid — quick filter shortcuts (Pizza, Biryani, Chinese, etc.)
- Featured restaurants carousel
- App store download badges (iOS + Android)
- City coverage map or text list

**Implementation notes:**
- Rendered as a static page (`generateStaticParams`) — no auth required
- Hero search bar uses Mapbox Geocoder to convert text to coordinates before redirect
- SEO: `<title>`, `<meta description>`, Open Graph tags

---

### About Us `[existing]`
**Route:** `/about`

Builds trust with customers and restaurant partners. Important for investor visibility too.

**Sections:**
- Mission & vision statement
- Founding story (short narrative paragraph)
- Company milestone timeline
- Team member cards — photo, name, role, LinkedIn link
- Core values grid (3–4 values with icons)
- Press mentions / media logos strip
- Careers CTA → links to `/careers` or external job board

**Implementation notes:**
- Fully static — no API calls needed
- Team photos uploaded to Cloudinary or stored in `/public/team/`
- Great page to demonstrate design quality in a portfolio

---

### Contact Us `[new]`
**Route:** `/contact`

Central hub for all support and partnership enquiries.

**Sections:**
- Contact form: name, email, subject category (dropdown), message, submit
- Department email tiles: Customer Support, Restaurant Partnerships, Press/Media, Careers
- Office location on an embedded Mapbox map
- Live chat widget integration (e.g. Crisp or Intercom free tier)

**Implementation notes:**
- Form submission hits `POST /api/contact` → Bull job → Nodemailer to support inbox
- Subject category dropdown routes internally to the right team email
- Mapbox static map embed (no GL JS needed here — use the Static Images API)

---

### Partner with Us `[new]`
**Route:** `/partners`

Restaurant owner acquisition page. Converts restaurant owners into platform partners.

**Sections:**
- Hero: "Grow your restaurant with us"
- Benefits grid: wider reach, analytics dashboard, same-day payouts
- Commission & payout structure (be transparent — builds trust)
- Multi-step restaurant signup form: business details → menu info → bank/Stripe Connect onboarding
- Testimonials from existing partner restaurants
- FAQ accordion (common objections: fees, exclusivity, tablet required?)

**Implementation notes:**
- Signup form creates a `restaurant` record with `status = PENDING_REVIEW`
- Stripe Connect onboarding triggered after admin approval
- Link from navbar "For Restaurants" or footer

---

## 2. Auth

### Login
**Route:** `/login`

**Features:**
- Email + password login
- Google OAuth (NextAuth provider)
- "Remember me" checkbox — extends refresh token expiry to 30 days
- Redirect to last visited page (`callbackUrl` query param) on success
- Link to `/signup` and `/forgot-password`

**Implementation notes:**
- JWT access token: 15-min expiry stored in memory
- Refresh token: 7-day expiry in httpOnly cookie, rotated on each use
- Failed login attempts: rate-limited to 5/min per IP via `express-rate-limit`

---

### Sign Up
**Route:** `/signup`

**Features:**
- Fields: full name, email, phone number, password (with strength indicator)
- Phone OTP verification step (SMS via Twilio or MSG91)
- Google OAuth signup as one-click alternative
- T&C checkbox (required) linking to `/terms` and `/privacy`

**Implementation notes:**
- `POST /auth/register` creates user with `role = customer`
- Phone OTP stored in Redis with 10-min TTL: `otp:{phone}` → hashed code
- Password hashed with bcrypt cost factor 12

---

### Forgot Password
**Route:** `/forgot-password`

**Features:**
- Email input → sends reset link via Nodemailer
- Token-gated reset form at `/reset-password?token=<JWT>`
- Token valid for 30 minutes, single-use (invalidated after use)
- Success/error state feedback

---

## 3. Core App (Authenticated)

All routes in this section require a valid session. Next.js middleware redirects unauthenticated users to `/login?callbackUrl=<current-path>`.

---

### Browse Restaurants
**Route:** `/restaurants`

The main app page. Most users land here after login.

**Features:**
- On load: requests `navigator.geolocation` → sends coordinates to `GET /restaurants?lat=&lng=&radius=5000`
- Mapbox GL map with restaurant pins (click pin → restaurant card popover)
- Scrollable list view alongside the map; toggle between map-only and list-only on mobile
- Filters: cuisine type (multi-select), min rating (slider), max delivery time, dietary tags (Veg, Vegan, Halal)
- Sort by: relevance (default), rating, delivery time, distance
- Promoted restaurant slots (pinned at top, visually distinguished)
- Skeleton loaders while fetching

**Implementation notes:**
- PostGIS query: `ST_DWithin` with GIST index on `restaurants.location`
- Coordinates from Geolocation API cached in Zustand store — not re-requested on every render
- Filters applied client-side on the already-fetched list (no extra API calls for filter changes)
- If Geolocation is denied, show a city/area text search fallback

---

### Restaurant Detail
**Route:** `/restaurants/[id]`

**Features:**
- Hero image, restaurant name, cuisine tags, rating (with count), open/closed status
- Estimated delivery time and delivery fee (calculated from user distance)
- Menu grouped by category (Starters, Mains, Breads, Desserts, Drinks)
- Each item: image, name, description, price, veg/non-veg badge, add to cart button
- Quantity stepper if item already in cart
- Reviews section: average stars, recent reviews (paginated)
- Single-restaurant cart rule: if user adds from a different restaurant, show confirmation modal — "Start new cart from [Restaurant B]? Your current cart will be cleared."

**Implementation notes:**
- Page uses `generateStaticParams` for popular restaurants (ISR with 60s revalidation)
- Cart state managed via `POST /cart/items` → stored in Redis `cart:{userId}`
- "Add to cart" is optimistic — updates UI before API response

---

### Cart
**Route:** `/cart`

**Features:**
- List of cart items: image, name, quantity stepper, line total
- Remove item button
- Promo / coupon code input → validates against `coupons` table on submit
- Order summary: subtotal, delivery fee, platform fee, discount, taxes, grand total
- Suggested add-ons (upsell) — items frequently ordered with current cart items
- "Proceed to Checkout" CTA

**Implementation notes:**
- Cart fetched from `GET /cart` (Redis-backed, cross-device)
- Promo code validation: `POST /cart/coupon` — checks expiry, usage limit, minimum order value
- Delivery fee computed server-side based on distance from restaurant to delivery address

---

### Checkout
**Route:** `/checkout`

3-step flow — each step is a section on one page (no separate URLs per step).

**Step 1 — Delivery address:**
- List of saved addresses with radio select
- "Add new address" expands an inline Mapbox geocoder + map pin picker
- Selected address stored in checkout state

**Step 2 — Payment:**
- Stripe Elements card input (PCI-compliant, no raw card data touches the server)
- Saved cards listed at top (loaded from Stripe Customer object)
- PaymentIntent created on page mount via `POST /orders` → `POST /orders/:id/pay`
- "Place Order" button triggers `stripe.confirmCardPayment()`

**Step 3 — Confirmation:**
- Order ID, estimated delivery time
- "Track your order" CTA → `/orders/:id`
- Confetti animation on success

**Implementation notes:**
- PaymentIntent created on mount (not on button click) to eliminate latency at payment moment
- Stripe webhook `payment_intent.succeeded` → updates `orders.status` to `CONFIRMED`
- Page is not accessible via back button after successful payment (replace history entry)

---

### Live Order Tracking
**Route:** `/orders/[id]`

The most technically complex page. Uses Socket.io for real-time updates.

**Features:**
- Mapbox map showing three pins: restaurant, driver (animated), delivery address
- Driver marker moves smoothly between GPS pings using linear interpolation via `requestAnimationFrame`
- Order status timeline: Confirmed → Preparing → Driver assigned → Picked up → Delivered
- ETA countdown timer (updated from server)
- Driver info card: name, vehicle type, photo, star rating
- Contact driver: click-to-call or in-app chat
- Issue reporter: "Something wrong?" → options (missing item, wrong order, etc.)

**Implementation notes:**
- On mount: `socket.connect()` → `socket.emit('join:order', orderId)`
- Receives `order:driverPosition` event every 3 seconds → interpolates marker
- Receives `order:status` events → advances timeline UI
- On unmount: `socket.disconnect()` — critical to prevent memory leaks
- Smooth driver animation: store `prevLatLng` and `nextLatLng`, compute `t = elapsed / 3000`, lerp between them each animation frame

---

### Order History
**Route:** `/orders`

**Features:**
- List of all orders, newest first, paginated (infinite scroll or "load more")
- Each order card: restaurant name + logo, date, items summary, total, status badge
- Active orders pinned to the top with a pulsing status indicator
- "Reorder" button — pre-fills cart with the same items (handles out-of-stock items gracefully)
- Download invoice PDF for completed orders

---

### Leave a Review `[new]`
**Route:** `/orders/[id]/review`

Triggered by a prompt shown on the order history page and via email notification 30 minutes after delivery.

**Features:**
- Rate the restaurant (1–5 stars)
- Rate the driver (1–5 stars)
- Optional text comment (max 500 characters)
- Photo upload (max 3 images, uploaded to Cloudinary)
- Submit → updates restaurant's average rating, triggers driver rating update

**Implementation notes:**
- Review form expires 48 hours after delivery (enforced server-side via `orders.delivered_at`)
- One review per order (unique constraint on `reviews.order_id`)
- After submit, redirect to order history with a thank-you toast

---

## 4. Profile (Authenticated)

All profile routes are nested under `/profile`. A shared layout component (`ProfileLayout`) renders the sidebar nav and guards the group with auth middleware.

---

### Profile Overview `[existing]`
**Route:** `/profile`

Hub page that links to all sub-sections.

**Features:**
- Avatar with upload button (Cloudinary direct upload)
- Display name, email, phone number (edit inline)
- Stats: total orders, loyalty points balance, member since date
- Quick link cards to all sub-pages (addresses, payments, favourites, notifications, settings)

---

### Saved Addresses `[existing]`
**Route:** `/profile/addresses`

**Features:**
- List of saved addresses with labels (Home, Work, Other)
- Add new address — Mapbox Geocoder search + draggable map pin to fine-tune
- Edit / delete existing addresses
- Set default delivery address

---

### Payment Methods `[existing]`
**Route:** `/profile/payments`

**Features:**
- List of saved cards (last 4 digits, expiry, brand logo) — loaded from Stripe Customer object
- Add new card via Stripe SetupIntent flow
- Remove card
- Set default payment method

**Implementation notes:**
- No raw card data stored on the server — all card data lives in Stripe
- `stripe.setupIntents.create()` on page load → Stripe Elements collects and tokenises

---

### Favourites `[new]`
**Route:** `/profile/favourites`

**Features:**
- Grid of favourite restaurants (heart-toggled from the browse/detail pages)
- List of saved menu items ("saved for later")
- Quick "Order again" CTA per favourite restaurant (pre-fills cart with last order from that restaurant)

---

### Notification Preferences `[existing]`
**Route:** `/profile/notifications`

**Features:**
- Toggle switches per notification type:
  - Order status updates (push / email)
  - Promotional offers (email)
  - New restaurant in your area (email)
  - Weekly order digest (email)
- Push notification permission request (Web Push API)

---

### Account Settings `[new]`
**Route:** `/profile/settings`

**Features:**
- Change email address (requires re-verification)
- Change phone number (requires OTP re-verification)
- Change password (requires current password)
- Danger zone:
  - Delete account (soft-delete with 30-day grace period)
  - Export personal data (GDPR Article 20 — returns a JSON/ZIP of all user data)
- Language preference (i18n)

---

## 5. Loyalty & Offers

### Offers & Coupons `[new]`
**Route:** `/offers`

**Features:**
- Active promo codes with expiry dates and minimum order requirements
- First-order discount banner (shown only to users with 0 orders)
- Referral reward tracker — see which friends signed up via your link
- Copy-to-clipboard for coupon codes

---

### Loyalty / Rewards `[new]`
**Route:** `/rewards`

The most interview-worthy page — requires a proper ledger table backend.

**Features:**
- Points balance (prominently displayed)
- Tier progress bar: Bronze (0–499 pts) → Silver (500–1999 pts) → Gold (2000+ pts)
- Tier benefits comparison table
- Points transaction history (earned per order, redeemed at checkout)
- "Redeem at checkout" — converts points to a discount (e.g. 100 pts = ₹10 off)
- Points expiry notice (points expire after 12 months of inactivity)

**Implementation notes:**
- Backend: `loyalty_transactions` table (append-only ledger: `user_id`, `order_id`, `type: earn|redeem`, `points`, `created_at`)
- Points balance = `SUM(points) WHERE type='earn'` minus `SUM(points) WHERE type='redeem'`
- Never mutate existing rows — only insert new transactions

---

### Refer a Friend `[new]`
**Route:** `/refer`

**Features:**
- User's unique referral link (generated from user ID + hash)
- Share buttons: WhatsApp, Email, copy link
- Tracker: "X friends signed up, Y completed their first order"
- Reward status: "₹50 credit earned" badges per completed referral

**Implementation notes:**
- Referral link: `/signup?ref=<referralCode>`
- On signup with `ref` param: store `referred_by` on new user record
- Credit triggered by webhook when referred user completes first order payment

---

## 6. Legal & Support

### Help / FAQ `[new]`
**Route:** `/help`

**Features:**
- Searchable FAQ (client-side search via Fuse.js)
- Topic categories: Orders, Payments, Account, Delivery, Restaurant issues
- Expandable accordion per question
- "Still need help?" CTA → opens live chat or navigates to `/contact`
- Authenticated users see "My recent orders" shortcut to report an issue on a specific order

---

### Privacy Policy
**Route:** `/privacy`

**Features:**
- Full GDPR-compliant privacy policy (static content)
- Cookie consent preferences manager
- Data retention schedule table
- User rights section (access, rectification, erasure, portability)
- Last updated date

---

### Terms of Service
**Route:** `/terms`

**Features:**
- User agreement (static content)
- Prohibited use policy
- Liability limitations
- Dispute resolution process
- Last updated date

---

## 7. Route Summary

| Route | Auth required | Type | Priority |
|-------|:---:|-------|:---:|
| `/` | No | Static (ISR) | P0 |
| `/about` | No | Static | P1 |
| `/contact` | No | Static + form | P2 |
| `/partners` | No | Static + form | P2 |
| `/login` | No | Auth | P0 |
| `/signup` | No | Auth | P0 |
| `/forgot-password` | No | Auth | P1 |
| `/restaurants` | Yes | Dynamic (SSR) | P0 |
| `/restaurants/[id]` | Yes | Dynamic (ISR) | P0 |
| `/cart` | Yes | Client | P0 |
| `/checkout` | Yes | Client | P0 |
| `/orders` | Yes | Client | P0 |
| `/orders/[id]` | Yes | Client (Socket.io) | P0 |
| `/orders/[id]/review` | Yes | Client | P1 |
| `/profile` | Yes | Client | P1 |
| `/profile/addresses` | Yes | Client | P1 |
| `/profile/payments` | Yes | Client | P1 |
| `/profile/favourites` | Yes | Client | P2 |
| `/profile/notifications` | Yes | Client | P2 |
| `/profile/settings` | Yes | Client | P1 |
| `/offers` | Yes | Client | P2 |
| `/rewards` | Yes | Client | P2 |
| `/refer` | Yes | Client | P2 |
| `/help` | No | Static | P2 |
| `/privacy` | No | Static | P1 |
| `/terms` | No | Static | P1 |

**Priority key:** P0 = MVP (must ship), P1 = launch-ready, P2 = post-launch iteration

---

*Last updated: June 2026*
