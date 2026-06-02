# Location-Based Food Delivery App — Tech Stack & Architecture

> A production-grade full stack food delivery platform with real-time order tracking, geospatial restaurant search, and marketplace payments.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [High-Level Architecture](#high-level-architecture)
3. [Service Breakdown](#service-breakdown)
4. [Data Flow](#data-flow)
5. [Infrastructure & DevOps](#infrastructure--devops)

---

## Tech Stack

### Frontend

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Framework | Next.js 14 (App Router) | Customer app & restaurant dashboard (SSR/SSG) |
| Driver App | React Native / Progressive Web App | GPS-enabled driver interface |
| Styling | Tailwind CSS | Utility-first responsive design |
| Maps | Mapbox GL JS | Restaurant map, live driver tracking |
| State | Zustand + React Query | Client state & server cache |
| Real-time | Socket.io Client | Live order status & driver location |
| Payments UI | Stripe Elements | PCI-compliant card input |

### Backend

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Runtime | Node.js 20 | JavaScript server runtime |
| REST API | Express.js | Core HTTP API server |
| WebSocket | Socket.io | Real-time bidirectional events |
| ORM | Prisma | Type-safe database access & migrations |
| Validation | Zod | Request schema validation |
| Auth | JWT + bcrypt | Stateless auth with refresh tokens |
| Jobs | BullMQ + Redis | Background job queue (emails, payouts) |
| Logging | Pino | Structured JSON logging |
| Monitoring | Sentry | Error tracking & performance |

### Database & Storage

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Primary DB | PostgreSQL 15 | All relational data |
| Geospatial | PostGIS extension | Radius search, distance queries |
| Cache & Sessions | Redis 7 | Driver locations (GEOADD), cart, sessions |
| Media Storage | Cloudinary | Restaurant & menu item images |

### Payments

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Payments | Stripe PaymentIntents | Customer checkout |
| Marketplace | Stripe Connect | Split payouts to restaurants & drivers |
| Webhooks | Stripe Webhooks | Async payment event handling |

### Infrastructure

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Containerisation | Docker + Docker Compose | Dev environment & service orchestration |
| Reverse Proxy | Nginx | SSL termination, rate limiting, routing |
| CI/CD | GitHub Actions | Automated test, build, deploy pipeline |
| Hosting | AWS EC2 | API and WebSocket server |
| Database | AWS RDS (PostgreSQL) | Managed production database |
| Process Manager | PM2 | Node.js process management in production |

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                          CLIENTS                            │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ Customer App │  │  Restaurant  │  │   Driver App     │  │
│  │  (Next.js)   │  │    Panel     │  │ (RN / PWA)       │  │
│  │  + Mapbox    │  │  (Next.js)   │  │ + Background GPS │  │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘  │
└─────────┼─────────────────┼───────────────────┼────────────┘
          │                 │                   │
          └─────────────────┼───────────────────┘
                            │  HTTPS / WSS
                   ┌────────▼────────┐
                   │   Nginx Gateway  │
                   │  Rate limit · SSL│
                   └────────┬────────┘
              ┌─────────────┼─────────────┐
              │             │             │
     ┌────────▼──────┐  ┌───▼──────────┐  │
     │  REST API     │  │  WebSocket   │  │
     │  (Express.js) │  │  (Socket.io) │  │
     │  Port 3001    │  │  Port 3002   │  │
     └────────┬──────┘  └───┬──────────┘  │
              │             │             │
   ┌──────────┼─────────────┼─────────────┼──────────┐
   │          │  DATA LAYER │             │          │
   │  ┌───────▼──────┐  ┌───▼──────┐  ┌──▼──────┐   │
   │  │  PostgreSQL  │  │  Redis   │  │ Stripe  │   │
   │  │  + PostGIS   │  │  Cache   │  │ Connect │   │
   │  └──────────────┘  └──────────┘  └─────────┘   │
   │                                                 │
   │  ┌──────────────┐  ┌──────────────┐            │
   │  │  BullMQ Jobs │  │  Cloudinary  │            │
   │  │  (Workers)   │  │  (Media CDN) │            │
   │  └──────────────┘  └──────────────┘            │
   └─────────────────────────────────────────────────┘
```

---

## Service Breakdown

### 1. Customer App (`apps/customer`)

The primary user-facing Next.js application.

**Key pages:**
- `/restaurants` — Map + list of nearby restaurants (PostGIS radius query)
- `/restaurants/[id]` — Restaurant detail, menu items, add to cart
- `/checkout` — Address selection, Stripe payment, order confirm
- `/orders/[id]` — Live tracking page: animated driver marker on Mapbox, order status timeline

**Notable patterns:**
- Restaurant list fetched server-side with coordinates from browser Geolocation API
- Cart stored in Redis on the server (not localStorage) for cross-device persistence
- Order tracking page opens a Socket.io connection and joins room `order:{id}` to receive live updates

---

### 2. Restaurant Panel (`apps/restaurant`)

A protected Next.js dashboard for restaurant owners.

**Key pages:**
- `/orders` — Live incoming orders board; accepts/rejects with one click
- `/menu` — Full CRUD for menu items with image upload
- `/analytics` — Revenue charts, top-selling items, average rating

**Notable patterns:**
- Owner joins Socket.io room `restaurant:{id}` to receive new order notifications in real time
- Menu images uploaded directly to Cloudinary via signed upload URL (no file data through API server)

---

### 3. Driver App (`apps/driver`)

A React Native app (or PWA fallback) for delivery drivers.

**Key screens:**
- **Available** — Toggle online/offline; see incoming job offers on a map
- **Active Order** — Turn-by-turn navigation hint, confirm pickup, confirm delivery
- **Earnings** — Trip history, daily/weekly earnings, Stripe payout status

**Notable patterns:**
- Background GPS via `expo-location` or the Web Geolocation API; emits coordinates to WebSocket server every 3 seconds while on an active order
- Availability status stored in both PostgreSQL (`drivers.is_active`) and Redis (for fast geo-matching lookups)

---

### 4. REST API (`packages/api`)

Core business logic over HTTP. Stateless; authentication via JWT Bearer tokens.

**Route groups:**

| Route prefix | Responsibility |
|-------------|---------------|
| `POST /auth/*` | Register, login, refresh token |
| `GET /restaurants` | Radius search with PostGIS `ST_DWithin` |
| `GET /restaurants/:id/menu` | Fetch menu items |
| `POST /orders` | Create order from cart (Prisma transaction) |
| `POST /orders/:id/pay` | Create Stripe PaymentIntent |
| `PATCH /orders/:id/status` | Advance order state machine |
| `GET /drivers/nearby` | Find available drivers (Redis GEORADIUS) |
| `POST /webhooks/stripe` | Handle payment events from Stripe |

**Key services:**

- `orderService.ts` — Owns the state machine; validates transitions, writes to `order_events` log, triggers `notifyService`
- `geoService.ts` — Wraps all PostGIS and Redis geo queries
- `driverMatchService.ts` — On order confirmation, queries Redis for nearest available driver and sends job offer via WebSocket

---

### 5. WebSocket Server (`packages/ws`)

A separate Socket.io process. Runs independently so horizontal scaling doesn't break connections.

**Room pattern:** Every active order has a room `order:{orderId}`. Customer, restaurant, and assigned driver all join the same room. Status changes and driver GPS updates are emitted to the room — no broadcasting to unrelated clients.

**Events:**

| Event | Direction | Payload |
|-------|-----------|---------|
| `driver:location` | Driver → Server | `{ lat, lng, orderId }` |
| `order:status` | Server → Room | `{ status, updatedAt }` |
| `order:driverPosition` | Server → Room | `{ lat, lng }` |
| `order:eta` | Server → Room | `{ etaSeconds }` |
| `restaurant:newOrder` | Server → Restaurant | `{ orderId, items, total }` |

**Driver location pipeline:**
1. Driver app emits `driver:location` every 3 seconds
2. WS server stores in Redis: `GEOADD driver:locations <lng> <lat> <driverId>`
3. WS server emits `order:driverPosition` to the order room
4. Customer tracking page interpolates between pings for smooth marker animation

---

## Data Flow

### Order placement flow

```
Customer selects items
        │
        ▼
POST /cart/items          → Redis: add items to cart:{userId}
        │
        ▼
POST /orders              → Prisma transaction:
                            1. Create order (status = PENDING)
                            2. Create order_items
                            3. Clear cart from Redis
        │
        ▼
POST /orders/:id/pay      → Create Stripe PaymentIntent
        │
        ▼
Stripe webhook fires      → payment_intent.succeeded
  (payment_intent.succeeded)  → Update order status to CONFIRMED
                               → Emit order:status to Socket.io room
                               → Trigger driverMatchService
        │
        ▼
Driver match              → GEORADIUS on Redis for nearest active driver
                          → Emit job offer to driver via Socket.io
        │
        ▼
Driver accepts            → status = DRIVER_ASSIGNED
                          → Driver begins emitting GPS
        │
        ▼
Driver confirms pickup    → status = PICKED_UP
Driver confirms delivery  → status = DELIVERED
                          → BullMQ job: Stripe Transfer to driver
                          → BullMQ job: send delivery email
        │
        ▼
status = COMPLETED        → Stripe payout to restaurant (scheduled)
                          → Prompt customer for review
```

### Geospatial restaurant search

```sql
-- Find restaurants within 5km, ordered by distance
SELECT
  r.*,
  ST_Distance(r.location, ST_MakePoint($lng, $lat)::geography) AS distance_m
FROM restaurants r
WHERE
  r.is_open = true
  AND ST_DWithin(
    r.location::geography,
    ST_MakePoint($lng, $lat)::geography,
    5000          -- metres
  )
ORDER BY distance_m ASC
LIMIT 20;
```

> The `location` column uses `GEOGRAPHY(POINT, 4326)` type with a GIST index. `ST_DWithin` on geography uses spherical distance (accurate across the globe), not planar distance.

---

## Infrastructure & DevOps

### Local development (`docker-compose.yml`)

```
Services:
  api        → Node.js Express  (port 3001)
  ws         → Socket.io server (port 3002)
  postgres   → PostgreSQL + PostGIS (port 5432)
  redis      → Redis 7           (port 6379)
  worker     → BullMQ worker process
```

All services share a Docker network. Hot reload via `nodemon` on the API and worker.

### CI/CD pipeline (GitHub Actions)

```
On: push to main

Jobs:
  1. lint      → ESLint + TypeScript tsc --noEmit
  2. test      → Jest unit tests + Prisma migrate test DB
  3. build     → Docker build for api, ws, worker images
  4. push      → Push images to Amazon ECR
  5. deploy    → SSH to EC2, pull new images, docker-compose up -d
```

### Production topology

```
Internet → Route 53 → EC2 (Nginx)
                          ├── api container    (PM2 cluster mode)
                          ├── ws  container    (PM2)
                          └── worker container (PM2)
                      ↓
                  AWS RDS (PostgreSQL + PostGIS)
                  ElastiCache (Redis)
                  Cloudinary (Media)
                  Stripe (Payments)
```

### Security checklist

- [ ] JWT access token: 15 min expiry; refresh token: 7 days, rotated on use
- [ ] All passwords hashed with bcrypt (cost factor 12)
- [ ] Helmet.js HTTP security headers on all Express responses
- [ ] express-rate-limit: 10 req/min on auth endpoints, 100 req/min general
- [ ] Stripe webhook signature verification (`stripe.webhooks.constructEvent`)
- [ ] All DB queries through Prisma (parameterised — no raw SQL interpolation)
- [ ] Cloudinary signed upload URLs (images never pass through API server)
- [ ] CORS restricted to known frontend origins in production
- [ ] Environment variables via `.env` (never committed); secrets in GitHub Actions secrets

---

*Last updated: June 2026*
