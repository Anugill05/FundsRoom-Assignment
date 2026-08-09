# FundsRoom — Mini ERP + CRM Operations Portal

FundsRoom is a small internal operations tool for a wholesale/distribution
business. The idea behind it: a single business owner or ops team is usually
juggling three things at once — who their customers are and when to follow
up with them, what's actually sitting in the warehouse, and what's gone out
the door on a challan (delivery note) versus what's still just a draft. Most
small distributors do this across a notebook, a WhatsApp group and an Excel
sheet. FundsRoom puts all three in one place, with the roles that actually
exist on a small ops team (admin, sales, warehouse, accounts) each seeing
only what's relevant to them.

This is a self-contained full-stack project: React/TypeScript on the
frontend, Node/Express/TypeScript on the backend, PostgreSQL via Prisma for
storage. No Tailwind, no component library — the UI is plain CSS built
around a small set of design tokens.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Architecture](#architecture)
4. [Folder structure](#folder-structure)
5. [Database design](#database-design)
6. [Authentication & RBAC](#authentication--rbac)
7. [Challan confirmation & stock transaction logic](#challan-confirmation--stock-transaction-logic)
8. [Product snapshot design](#product-snapshot-design)
9. [API overview](#api-overview)
10. [Prerequisites](#prerequisites)
11. [Environment variables](#environment-variables)
12. [Local installation](#local-installation)
13. [Database migrations & seed data](#database-migrations--seed-data)
14. [Running the app](#running-the-app)
15. [Test credentials](#test-credentials)
16. [Deployment (Neon + Render + Vercel)](#deployment-neon--render--vercel)
17. [Postman collection](#postman-collection)
18. [Assumptions & design decisions](#assumptions--design-decisions)
19. [Known limitations](#known-limitations)
20. [Possible future improvements](#possible-future-improvements)

---

## Features

**CRM**
- Customer records with business name, mobile, email, GST number, type
  (Retail / Wholesale / Distributor), status (Lead / Active / Inactive),
  address, follow-up date and notes.
- Search, filter (status/type) and pagination on the customer list.
- Customer detail page with tabs for Overview, Follow-up history and the
  customer's Challans — this is the "CRM record" view.
- Follow-up notes with a timeline, plus a dedicated Follow-ups page showing
  everyone due for contact in the next 7 days.

**Inventory**
- Products with SKU, category, unit price, current stock, minimum-stock
  threshold and a warehouse/location field.
- Manual stock IN/OUT adjustments, each one recorded as a `StockMovement`
  with a reason, the acting user, and a timestamp.
- Low-stock badge/filter driven off `stock <= minStock`, not a hardcoded
  number.
- Full stock movement ledger with filtering by product, type and date
  range.

**Sales challans**
- Pick a customer, add any number of products with quantities, and the
  system generates a unique challan number (`CH-<year>-<sequence>`).
- Draft → Confirm → Cancel lifecycle. Confirming is the one operation that
  touches stock, and it's fully transactional (see below).
- Historical challans keep the product name/SKU/price exactly as they were
  at the time, even if the product is renamed or repriced later.

**Dashboard**
- Real numbers from the database: total/active customers, product count,
  total stock value, low-stock count, draft/confirmed challan counts,
  today's confirmed sales, recent challans, recent stock movements and
  upcoming follow-ups.

**Notifications**
- Database-backed notifications for low stock, challan confirmation and
  challan cancellation, fanned out to the roles that care (see
  [Authentication & RBAC](#authentication--rbac)).
- Unread count badge on the bell icon, polled every 30 seconds, with a
  dropdown preview and a full notifications page. Mark-one/mark-all-read.

**Security & platform**
- JWT auth, bcrypt password hashing, role-based authorization enforced in
  Express middleware (not just hidden buttons on the frontend).
- Helmet, CORS restricted to a configured origin, rate limiting on login
  and on the API in general.
- Zod validation on every write endpoint, centralized error handling with
  consistent JSON responses and no leaked stack traces in production.

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router 7, plain CSS (custom design tokens) |
| Backend | Node.js, TypeScript, Express |
| Database | PostgreSQL, accessed through Prisma ORM |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Validation | Zod |
| Security middleware | Helmet, cors, express-rate-limit |
| Dev database | Docker Compose (local Postgres container) — optional, see below |

## Architecture

```
                     ┌─────────────────────┐
                     │   React (Vite) SPA  │
                     │  services/ (fetch)   │
                     └──────────┬───────────┘
                                │ REST (JSON, Bearer JWT)
                     ┌──────────▼───────────┐
                     │   Express API        │
                     │  routes → middleware │
                     │  (auth, validate)    │
                     │  → controllers       │
                     │  → services          │
                     └──────────┬───────────┘
                                │ Prisma Client
                     ┌──────────▼───────────┐
                     │     PostgreSQL        │
                     └───────────────────────┘
```

The backend follows a fairly standard layered structure:

- **routes/** wire up HTTP method + path + middleware chain (auth →
  role check → validation → controller).
- **controllers/** are thin — they pull data off `req`, call a service,
  and shape the HTTP response. No business logic lives here.
- **services/** hold the actual business logic and all Prisma calls.
  This is where the challan confirmation transaction, stock adjustment
  logic and notification fan-out live.
- **validators/** are Zod schemas, one per resource.
- **middleware/** has the JWT auth guard, the role guard, the Zod
  validation wrapper, the rate limiters and the centralized error
  handler.

The frontend mirrors this with a `services/` API layer (one file per
resource, all going through a single `apiClient.ts` fetch wrapper),
React Context for auth and toasts, and a `pages/` directory with one
component per route.

## Folder structure

```
.
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # data model
│   │   ├── migrations/
│   │   └── seed.ts              # seed script
│   ├── src/
│   │   ├── config/              # env loading, Prisma client singleton
│   │   ├── middleware/          # auth, rbac, validation, rate limit, errors
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/            # business logic + all DB access
│   │   ├── validators/          # Zod schemas
│   │   ├── utils/               # ApiError, jwt, password, challan numbers
│   │   ├── app.ts               # express app assembly
│   │   └── server.ts            # entrypoint
│   ├── docker-compose.dev.yml   # optional local Postgres for development
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/          # layout (nav rail, topbar), ui primitives, icons
│   │   ├── context/              # AuthContext, ToastContext
│   │   ├── hooks/
│   │   ├── pages/                # one file per route
│   │   ├── routes/               # ProtectedRoute, RoleRoute guards
│   │   ├── services/             # fetch wrapper + one file per resource
│   │   ├── styles/               # tokens.css + global.css (no framework)
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── postman/
│   ├── FundsRoom.postman_collection.json
│   └── FundsRoom.postman_environment.json
├── .gitignore
└── README.md
```

## Database design

Eight models, all in `backend/prisma/schema.prisma`:

- **User** — `id, name, email (unique), passwordHash, role, isActive`.
  Role is an enum: `ADMIN | SALES | WAREHOUSE | ACCOUNTS`.
- **Customer** — CRM record. `type` (`RETAIL|WHOLESALE|DISTRIBUTOR`) and
  `status` (`LEAD|ACTIVE|INACTIVE`) are enums. Indexed on status, type,
  followUpDate and name for the list/search/filter views.
- **CustomerFollowUp** — one-to-many off Customer, cascade-deletes with
  the customer.
- **Product** — `sku` is unique. `unitPrice` is `Decimal(12,2)` (not a
  float, to avoid rounding drift on money). `stock`/`minStock` are ints.
- **StockMovement** — `type` (`IN|OUT`), quantity, reason, optional
  `challanId` link (set when the movement was caused by a challan
  confirm/cancel rather than a manual adjustment), and who created it.
- **Challan** — `challanNo` is unique. `status`
  (`DRAFT|CONFIRMED|CANCELLED`), `totalQty`, `totalAmount`,
  `confirmedAt`/`cancelledAt` timestamps.
- **ChallanItem** — see [Product snapshot design](#product-snapshot-design)
  below for why this doesn't just foreign-key straight to live product
  data.
- **Notification** — `type` enum, `title`, `message`, `isRead`, optional
  `link` back into the SPA.

Foreign keys and `onDelete` behavior are explicit in the schema (e.g.
`CustomerFollowUp` and `ChallanItem` cascade-delete with their parent;
everything else uses the default restrict behavior so you can't silently
orphan a stock movement or challan item).

## Authentication & RBAC

Login returns a JWT (`sub`, `role`, `email` in the payload, 8h expiry by
default) which the frontend stores and sends as `Authorization: Bearer
<token>`. Every protected route runs through two middlewares:

1. `authenticate` — verifies the JWT, loads the user from the DB (so a
   deactivated user is locked out immediately, not just when their token
   expires), attaches `req.user`.
2. `authorize(...roles)` — a simple allow-list check against
   `req.user.role`. This runs on the backend for every write and most
   read endpoints — the frontend also hides buttons/nav items the user
   can't use, but that's a UX nicety, not the actual security boundary.

Role responsibilities as implemented:

| Role | Customers/Follow-ups | Products | Stock adjustments | Challans | Users |
|---|---|---|---|---|---|
| **ADMIN** | full CRUD + delete | full CRUD + deactivate | yes | full CRUD + confirm/cancel | manage |
| **SALES** | full CRUD (no delete) | view only | no | create/edit/confirm/cancel | no |
| **WAREHOUSE** | no access | full CRUD (no deactivate) | yes | view only | no |
| **ACCOUNTS** | view only | view only | no | view only | no |

Dashboard and notifications are available to all authenticated roles;
the data returned is the same shape for everyone, filtered only by what
the role's other endpoints already restrict.

## Challan confirmation & stock transaction logic

This is the part of the assignment that actually matters, so it's worth
spelling out exactly what happens.

**Creating a challan** (`POST /challans`) always creates it as `DRAFT`
and never touches stock. You can add/change items and quantities freely
while it's a draft (`PUT /challans/:id`) — none of that affects
inventory either.

**Confirming a challan** (`POST /challans/:id/confirm`,
`backend/src/services/challan.service.ts`) is where stock actually moves,
and it happens inside a single Prisma interactive transaction:

```ts
await prisma.$transaction(async (tx) => {
  // 1. Re-load the challan + items inside the transaction, verify DRAFT
  // 2. For every item:
  const result = await tx.product.updateMany({
    where: { id: item.productId, stock: { gte: item.quantity } },
    data: { stock: { decrement: item.quantity } },
  });
  if (result.count === 0) {
    throw ApiError.badRequest(`Insufficient stock for ${item.productName}...`);
    //  ^ throwing here rolls back the ENTIRE transaction — any
    //    decrements already applied to earlier items in the loop are
    //    undone too. Nothing is left half-done.
  }
  // 3. create an OUT StockMovement linked to this challan for the item
  // 4. after the loop: flip the challan to CONFIRMED, set confirmedAt
});
```

Two things make this safe:

- **The `WHERE stock >= quantity` guard on the `updateMany`** means the
  stock check and the decrement happen as one atomic database operation,
  not a separate `SELECT` followed by an `UPDATE`. Postgres takes a row
  lock on the update, so if two requests tried to confirm challans for
  the same product at the same time, the second one simply sees the
  already-decremented stock when its own `updateMany` runs — no race
  where both reads see enough stock before either writes.
- **A thrown error inside `prisma.$transaction(async (tx) => ...)`
  rolls back everything that transaction did**, including earlier
  iterations of the item loop. So if item 3 of 5 doesn't have enough
  stock, items 1 and 2's decrements are rolled back too. The challan
  stays `DRAFT`, stock is untouched, and the caller gets a clear 400
  with the product name and the shortfall.

**Cancelling a challan** (`POST /challans/:id/cancel`) behaves
differently depending on where it's cancelling from:
- Cancelling a `DRAFT` just flips the status — stock was never touched,
  so there's nothing to reverse.
- Cancelling a `CONFIRMED` challan restores the stock it had deducted,
  creating matching `IN` stock movements (again inside one transaction),
  and only then marks it `CANCELLED`. This models the realistic case of
  "we confirmed this sale, customer cancelled, put the stock back."

Manual stock adjustments from the Products page
(`POST /products/:id/stock`) go through the same "atomic guard + reject
without side effects" pattern for `OUT` movements, just without the
challan wrapper.

I verified all of this with a scripted end-to-end pass against a running
instance (see the [manual testing](#local-installation) notes) —
specifically: draft creation leaves stock untouched; confirm deducts
exactly once per item; a confirm with insufficient stock returns 400 and
leaves the database byte-for-byte unchanged (checked by re-reading stock
and challan status after the failed call); and cancelling a confirmed
multi-item challan restores every item's stock exactly.

## Product snapshot design

`ChallanItem` stores `productName`, `productSku`, `unitPrice` and
`quantity` as plain columns, copied from the `Product` at the moment the
item is added to the challan — it does **not** compute these by joining
to the live `Product` row every time the challan is displayed.

Why: if a challan was created in January at ₹500/unit and the product's
price changes to ₹650/unit in March, the January challan needs to keep
showing ₹500. It's a record of what was actually sold, at what price, at
that time — not a live view that would silently rewrite history every
time someone edits the product catalog. The `productId` foreign key is
still kept on `ChallanItem` so you can navigate back to the current
product if you need to, but the display and total calculations always
use the snapshot fields, never a fresh lookup.

## API overview

All endpoints are under `/api`, all return
`{ success: true, data, meta? }` on success or
`{ success: false, message, errors? }` on failure, and all except
`/auth/login` require a Bearer token.

| Resource | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password` |
| Customers | `GET/POST /customers`, `GET/PUT/DELETE /customers/:id`, `POST /customers/:id/follow-ups`, `GET /customers/follow-ups/upcoming` |
| Products | `GET/POST /products`, `GET/PUT/DELETE /products/:id`, `POST /products/:id/stock`, `GET /products/stock-movements`, `GET /products/categories` |
| Challans | `GET/POST /challans`, `GET/PUT/DELETE /challans/:id`, `POST /challans/:id/confirm`, `POST /challans/:id/cancel` |
| Dashboard | `GET /dashboard/summary` |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all` |
| Users | `GET/POST /users`, `PUT /users/:id` (admin only) |

List endpoints support `page`, `pageSize`, plus resource-specific filters
(`search`, `status`, `type`, `category`, `lowStockOnly`, etc.) and return
a `meta: { page, pageSize, total, totalPages }` block.

Errors are centralized in `backend/src/middleware/errorHandler.ts`:
Zod validation failures → 400 with an `errors` array, auth failures →
401, RBAC failures → 403, missing resources → 404, unique-constraint
violations → 409, everything unexpected → 500 with a generic message
(the real error is logged server-side, not sent to the client).

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL 14+ (a local install, Docker, or a hosted instance like
  Neon — pick one)
- Docker Desktop, only if you want to use the provided
  `docker-compose.dev.yml` for local Postgres instead of installing it
  natively

## Environment variables

**backend/.env** (copy from `backend/.env.example`):

| Variable | Purpose | Example |
|---|---|---|
| `DATABASE_URL` | Postgres connection string | `postgresql://fundsroom:fundsroom@localhost:5544/fundsroom?schema=public` |
| `JWT_SECRET` | Secret used to sign JWTs — use a long random value | `change-this-to-a-long-random-secret-in-production` |
| `JWT_EXPIRES_IN` | Token lifetime | `8h` |
| `PORT` | API port | `4000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |

**frontend/.env** (copy from `frontend/.env.example`):

| Variable | Purpose | Example |
|---|---|---|
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:4000/api` |

Never commit real `.env` files — only the `.env.example` templates are
tracked.

## Local installation

```bash
# 1. Clone / unzip, then install both apps
cd backend && npm install
cd ../frontend && npm install

# 2. Set up environment files
cd ../backend && cp .env.example .env
cd ../frontend && cp .env.example .env
```

If you don't already have a Postgres instance, the fastest path is the
bundled dev compose file (uses port 5544 so it won't clash with a
Postgres you might already have running on 5432):

```bash
cd backend
docker compose -f docker-compose.dev.yml up -d
```

This matches the `DATABASE_URL` already in `backend/.env.example`. If
you're pointing at your own Postgres or Neon instead, just edit
`DATABASE_URL` in `backend/.env` accordingly.

## Database migrations & seed data

```bash
cd backend
npx prisma generate        # generate the Prisma client
npx prisma migrate deploy  # apply migrations (use `migrate dev` if you're
                            # actively changing schema.prisma yourself)
npm run prisma:seed        # populate demo data
```

The seed script creates:
- One user per role (see [test credentials](#test-credentials) below)
- 5 customers across all three types and all three statuses, with a
  couple of follow-up notes
- 8 products, several deliberately seeded at or below their minimum
  stock so the low-stock UI has something to show
- Opening stock `IN` movements for every product
- Three example challans: one `DRAFT`, one `CONFIRMED` (with its stock
  already deducted and an `OUT` movement recorded), one `CANCELLED`
- Low-stock notifications for the warehouse and admin users

The seed script is idempotent for users/products/customers (it looks
up by unique fields before creating), so re-running it after the first
time won't duplicate your core data, though it will skip re-creating
challans if any already exist.

## Running the app

```bash
# Terminal 1 - backend (http://localhost:4000)
cd backend
npm run dev

# Terminal 2 - frontend (http://localhost:5173)
cd frontend
npm run dev
```

Open `http://localhost:5173` and log in with any of the seeded accounts
below.

**Production builds** (verified locally before delivery):

```bash
cd backend && npm run build && npm start     # compiles to dist/, runs node dist/server.js
cd frontend && npm run build && npm run preview  # compiles to dist/, serves it for a smoke check
```

## Test credentials

Password is the same for all four seeded accounts:

```
Passw0rd!123
```

| Role | Email |
|---|---|
| Admin | `admin@fundsroom.com` |
| Sales | `sales@fundsroom.com` |
| Warehouse | `warehouse@fundsroom.com` |
| Accounts | `accounts@fundsroom.com` |

The login page also has one-click "fill demo credentials" buttons for
each role so you don't have to type these out.

## Deployment (Neon + Render + Vercel)

**1. Database — Neon**
- Create a Neon project and copy the pooled connection string.
- Run `npx prisma migrate deploy` against it once (from your machine or
  a one-off Render job) before the API goes live, then run
  `npm run prisma:seed` if you want the demo data in production too.

**2. Backend — Render**
- New Web Service, root directory `backend/`.
- Build command: `npm install && npx prisma generate && npm run build`
- Start command: `npm start`
- Environment variables: `DATABASE_URL` (from Neon), `JWT_SECRET` (a
  freshly generated long random string — don't reuse the dev one),
  `JWT_EXPIRES_IN`, `PORT` (Render sets this for you, but the app reads
  `process.env.PORT` so it works either way), `NODE_ENV=production`,
  `FRONTEND_URL` (your deployed Vercel URL, e.g.
  `https://fundsroom.vercel.app` — this is what CORS checks against, so
  it has to be exact).

**3. Frontend — Vercel**
- New Project, root directory `frontend/`.
- Framework preset: Vite. Build command `npm run build`, output
  directory `dist`.
- Environment variable: `VITE_API_URL` set to your Render backend URL
  plus `/api`, e.g. `https://fundsroom-api.onrender.com/api`.

After both are live, double-check `FRONTEND_URL` on Render matches the
real Vercel domain exactly (including `https://`, no trailing slash) —
that's the one thing that silently breaks CORS if it's off.

## Postman collection

Import both files from `postman/`:
- `FundsRoom.postman_collection.json` — every endpoint, organized into
  folders (Auth, Customers, Products & Inventory, Challans, Dashboard,
  Notifications, Users).
- `FundsRoom.postman_environment.json` — sets `baseUrl` to
  `http://localhost:4000/api` and empty placeholders for `token`,
  `customerId`, `productId`, `challanId`, `notificationId`.

Run "Auth → Login as Admin" first — it has a test script that
automatically writes the returned JWT into the `token` environment
variable, and the collection's requests are all pre-configured to send
it as a Bearer token. "Create Customer", "Create Product" and "Create
Challan" similarly write their created IDs into the environment so the
rest of the folder can chain off them without manual copy-pasting.

## Assumptions & design decisions

- **Draft challans are deleted-and-recreated from the UI, not
  edited in place.** The backend has a working `PUT /challans/:id` for
  programmatic edits (and the Postman collection exercises it), but the
  frontend intentionally only exposes create/confirm/cancel/delete —
  the create screen already covers the "get the items right before
  confirming" need, and I'd rather ship a smaller, fully-working surface
  than a half-featured inline editor.
- **Cancelling a confirmed challan restocks it.** The assignment brief
  only explicitly required the confirm path to be transactional, but a
  cancel that didn't reverse stock felt like it would leave the
  inventory numbers meaningfully wrong, so it's implemented the same
  way (transactional, with real `IN` movements) rather than left as a
  pure status flip.
- **Notifications are role-targeted, not broadcast to everyone.** Low
  stock goes to Warehouse + Admin; challan confirm/cancel goes to Sales
  + Warehouse + Accounts + Admin. Admin always gets a copy of every
  notification type, on the theory that nothing operationally important
  should be invisible to the admin account.
- **No global search bar in the top nav.** Each list page (Customers,
  Products, Challans) has its own working search against the real API.
  A decorative top-bar search that didn't actually search anything felt
  worse than not having one.
- Money is stored as `Decimal(12,2)` in Postgres and serialized as a
  string over the API (this is standard Prisma behavior for Decimal) —
  the frontend converts with `Number(...)` before formatting, which is
  fine at this scale but is worth knowing if you extend the money
  handling.

## Known limitations

- There's no automated test suite (Jest/Vitest) — verification for this
  submission was done with a scripted end-to-end smoke test against a
  running instance (covering RBAC, CRUD, and the challan/stock
  transaction edge cases) plus manual/browser UI testing, not a
  committed `__tests__` directory. Worth adding before this goes further
  than a demo/assignment project.
- `npm audit` flags a moderate-severity advisory in `esbuild`/Vite's dev
  server (it allows a malicious website to proxy requests through the
  dev server while it's running locally). It does not affect the
  production build output or the deployed app — fixing it cleanly
  requires a Vite 8 major upgrade, which felt like unnecessary risk this
  close to delivery. Worth revisiting.
- Notifications are polled (every 30s) rather than pushed, per the
  assignment's explicit instruction to avoid WebSockets/Socket.IO. This
  means there's up to a 30-second delay before the bell badge updates
  after an event on someone else's session.
- The challan number scheme (`CH-<year>-<count-of-challans-this-year +
  1>`) has a documented fallback (timestamp suffix) for the extremely
  unlikely case of two challans computing the same sequence number in
  the same transaction window, but it hasn't been load-tested under
  real concurrency.

## Possible future improvements

- PDF export for challans (delivery note / invoice format)
- A returns/credit-note flow, separate from "cancel", for partial
  returns against a confirmed challan
- Dockerfiles for the app itself (the current `docker-compose.dev.yml`
  is just a convenience Postgres container for local development, not
  an application container)
- GitHub Actions for CI (typecheck + build on PR)
- Basic automated tests (Vitest for the frontend, Jest/Supertest for the
  backend API)
