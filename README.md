# FundsRoom — Mini ERP + CRM Operations Portal

Full Stack Developer Case Study Submission

FundsRoom is a small internal operations tool for a wholesale/distribution
business — customers (CRM), stock (inventory) and sales challans in one
place, with role-based access for Admin, Sales, Warehouse and Accounts.

Built with React/TypeScript on the frontend, Node/Express/TypeScript on
the backend, and PostgreSQL via Prisma for storage.

---

## Live Links

- Live Frontend: https://funds-room-frontend1.vercel.app/
- Live Backend API: https://fundsroom-backend1.onrender.com
- GitHub Repo: https://github.com/Anugill05/FundsRoom-Assignment
- Postman Collection: `postman/` folder in this repo

Note: the backend runs on Render's free tier, so it spins down when idle.
The first request after inactivity can take 30–50 seconds to respond.

## Test Credentials

Password is the same for all seeded accounts: `Passw0rd!123`

- Admin — admin@fundsroom.com
- Sales — sales@fundsroom.com
- Warehouse — warehouse@fundsroom.com
- Accounts — accounts@fundsroom.com

The login page also has one-click "fill demo credentials" buttons for
each role.

---

## Features

**CRM**
Customer records (name, mobile, email, GST, type, status, address,
follow-up date, notes), search/filter/pagination, a customer detail page
with follow-up history and challans, and a follow-ups page showing
everyone due for contact in the next 7 days.

**Inventory**
Products with SKU, category, price, stock and minimum-stock threshold.
Manual stock IN/OUT adjustments, each logged as a StockMovement with
reason, user and timestamp. Low-stock badge/filter based on
`stock <= minStock`. Full movement ledger with filters.

**Sales Challans**
Pick a customer, add products and quantities, auto-generate a challan
number. Draft → Confirm → Cancel lifecycle. Confirming is the only step
that touches stock, and it's fully transactional. Historical challans
keep the product name/SKU/price as they were at the time of sale, even
if the product changes later.

**Dashboard**
Real numbers from the database — customers, products, stock value,
low-stock count, challan counts, today's sales, recent activity, and
upcoming follow-ups.

**Notifications**
Role-targeted notifications for low stock and challan events, unread
badge polled every 30 seconds, mark-one/mark-all-read.

**Security**
JWT auth, bcrypt password hashing, role checks enforced in Express
middleware (not just hidden on the frontend), Helmet, CORS, rate
limiting, Zod validation on every write endpoint, centralized error
handling.

---

## Tech Stack

Frontend: React 18, TypeScript, Vite, React Router 7, plain CSS (no
framework or component library).

Backend: Node.js, TypeScript, Express.

Database: PostgreSQL via Prisma ORM.

Auth: JWT (jsonwebtoken) + bcryptjs.

Validation: Zod.

Security: Helmet, cors, express-rate-limit.

Deployment: Vercel (frontend), Render (backend), Neon (database).

---

## Architecture

React SPA → REST API (JSON, Bearer JWT) → Express → PostgreSQL (via
Prisma).

Backend layers:
- `routes/` wire up method + path + middleware (auth → role check →
  validation → controller).
- `controllers/` are thin — pull data off `req`, call a service, shape
  the response. No business logic here.
- `services/` hold the actual business logic and all Prisma calls. This
  is where the challan confirmation transaction, stock logic and
  notification fan-out live.
- `validators/` are Zod schemas, one per resource.
- `middleware/` has the JWT guard, role guard, validation wrapper, rate
  limiters and the centralized error handler.

Frontend mirrors this with a `services/` API layer (one file per
resource through a single `apiClient.ts` fetch wrapper), React Context
for auth and toasts, and a `pages/` directory with one component per
route.

## Folder Structure

```
.
├── backend/
│   ├── prisma/            # schema, migrations, seed script
│   ├── src/
│   │   ├── config/         # env loading, Prisma client
│   │   ├── middleware/     # auth, rbac, validation, rate limit, errors
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/       # business logic + DB access
│   │   ├── validators/     # Zod schemas
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── docker-compose.dev.yml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── styles/
│   │   └── types/
│   └── .env.example
├── postman/
└── README.md
```

---

## Database Design

Eight Prisma models:

- User — name, email (unique), passwordHash, role (ADMIN, SALES,
  WAREHOUSE, ACCOUNTS), isActive.
- Customer — CRM record with type (RETAIL/WHOLESALE/DISTRIBUTOR) and
  status (LEAD/ACTIVE/INACTIVE), indexed on status, type, followUpDate,
  name.
- CustomerFollowUp — one-to-many off Customer, cascade-deletes with it.
- Product — unique SKU, unitPrice as Decimal(12,2) to avoid rounding
  drift, stock/minStock as ints.
- StockMovement — type (IN/OUT), quantity, reason, optional challanId
  link, creator.
- Challan — unique challanNo, status (DRAFT/CONFIRMED/CANCELLED),
  totalQty, totalAmount, timestamps.
- ChallanItem — snapshot fields (see below).
- Notification — type, title, message, isRead, optional link.

Foreign keys and onDelete behavior are explicit — cascade only where it
makes sense (follow-ups, challan items), restrict everywhere else so
nothing gets silently orphaned.

## Authentication & RBAC

Login returns a JWT (sub, role, email; 8h expiry by default), sent as
`Authorization: Bearer <token>`. Every protected route runs through:

1. `authenticate` — verifies the JWT and loads the user from the DB
   (so a deactivated user is locked out immediately, not just when
   their token expires).
2. `authorize(...roles)` — an allow-list check against the user's role,
   enforced on the backend for every write and most read endpoints.
   The frontend also hides buttons the user can't use, but that's a UX
   nicety, not the real security boundary.

Role responsibilities:
- Admin — full access everywhere, including user management.
- Sales — full CRUD on customers (no delete), view-only products, full
  challan lifecycle including confirm/cancel, no stock adjustments.
- Warehouse — full product/stock CRUD, view-only challans, no customer
  access.
- Accounts — view-only across customers, products and challans.

Dashboard and notifications are available to all roles, filtered by
what each role's other endpoints already restrict.

## Challan Confirmation & Stock Transaction Logic

This is the core business logic of the assignment.

Creating a challan (`POST /challans`) always creates it as DRAFT and
never touches stock. Items/quantities can be freely edited while it's a
draft (`PUT /challans/:id`) without affecting inventory.

Confirming a challan (`POST /challans/:id/confirm`, in
`challan.service.ts`) is where stock moves, inside one Prisma
interactive transaction. For each item, the service runs:

```ts
const result = await tx.product.updateMany({
  where: { id: item.productId, stock: { gte: item.quantity } },
  data: { stock: { decrement: item.quantity } },
});
if (result.count === 0) {
  throw ApiError.badRequest(`Insufficient stock for ${item.productName}...`);
}
```

Two things make this safe:

- The `WHERE stock >= quantity` guard on `updateMany` makes the check
  and the decrement one atomic database operation, not a separate
  SELECT then UPDATE. Postgres locks the row, so two simultaneous
  confirms on the same product can't both see enough stock before
  either writes.
- Throwing inside `prisma.$transaction(async (tx) => ...)` rolls back
  everything the transaction did, including earlier items in the loop.
  If item 3 of 5 lacks stock, items 1 and 2's decrements are undone
  too. The challan stays DRAFT, stock is untouched, and the caller gets
  a 400 naming the product and the shortfall.

Cancelling a challan (`POST /challans/:id/cancel`):
- From DRAFT — just flips the status, nothing to reverse.
- From CONFIRMED — restores the deducted stock with matching IN stock
  movements, inside one transaction, then marks it CANCELLED.

Manual stock adjustments (`POST /products/:id/stock`) use the same
atomic-guard pattern for OUT movements, without the challan wrapper.

Verified with a scripted end-to-end pass: draft creation leaves stock
untouched, confirm deducts exactly once per item, a confirm with
insufficient stock returns 400 and leaves the database unchanged, and
cancelling a confirmed multi-item challan restores every item's stock
exactly.

## Product Snapshot Design

ChallanItem stores productName, productSku, unitPrice and quantity as
plain columns, copied from the Product at the moment the item is added
— not computed by joining to the live Product row on every display.

Why: if a challan was created in January at ₹500/unit and the price
changes to ₹650/unit in March, the January challan should still show
₹500. It's a record of what was actually sold, not a live view that
silently rewrites history whenever the catalog changes. `productId` is
still kept on ChallanItem for navigation back to the current product,
but display and totals always use the snapshot fields.

## API Overview

All endpoints are under `/api`. Success responses look like
`{ success: true, data, meta? }`, failures like
`{ success: false, message, errors? }`. Everything except
`/auth/login` requires a Bearer token.

- Auth — `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password`
- Customers — `GET/POST /customers`, `GET/PUT/DELETE /customers/:id`,
  `POST /customers/:id/follow-ups`, `GET /customers/follow-ups/upcoming`
- Products — `GET/POST /products`, `GET/PUT/DELETE /products/:id`,
  `POST /products/:id/stock`, `GET /products/stock-movements`,
  `GET /products/categories`
- Challans — `GET/POST /challans`, `GET/PUT/DELETE /challans/:id`,
  `POST /challans/:id/confirm`, `POST /challans/:id/cancel`
- Dashboard — `GET /dashboard/summary`
- Notifications — `GET /notifications`, `GET /notifications/unread-count`,
  `POST /notifications/:id/read`, `POST /notifications/read-all`
- Users — `GET/POST /users`, `PUT /users/:id` (admin only)

List endpoints support `page`, `pageSize` and resource-specific filters
(`search`, `status`, `type`, `category`, `lowStockOnly`, etc.), and
return a `meta: { page, pageSize, total, totalPages }` block.

Errors are centralized: Zod failures → 400 with an errors array, auth
failures → 401, RBAC failures → 403, missing resources → 404,
unique-constraint violations → 409, everything unexpected → 500 with a
generic message (the real error is logged server-side only).

---

## Local Setup

Prerequisites: Node.js 20+, npm, and PostgreSQL 14+ (local, Docker, or
hosted like Neon).

```bash
git clone https://github.com/Anugill05/FundsRoom-Assignment.git
cd FundsRoom-Assignment

cd backend && npm install
cd ../frontend && npm install

cd ../backend && cp .env.example .env
cd ../frontend && cp .env.example .env
```

If you don't have Postgres running, use the bundled dev compose file
(port 5544, so it won't clash with a Postgres on 5432):

```bash
cd backend
docker compose -f docker-compose.dev.yml up -d
```

This matches the `DATABASE_URL` in `backend/.env.example`. Point at
your own Postgres or Neon instead by editing `DATABASE_URL` in
`backend/.env`.

## Environment Variables

backend/.env:
- `DATABASE_URL` — Postgres connection string
- `JWT_SECRET` — long random secret used to sign JWTs
- `JWT_EXPIRES_IN` — token lifetime, e.g. `8h`
- `PORT` — API port, e.g. `4000`
- `NODE_ENV` — `development` or `production`
- `FRONTEND_URL` — allowed CORS origin(s), comma-separated

frontend/.env:
- `VITE_API_URL` — base URL of the backend API, e.g.
  `http://localhost:4000/api`

Never commit real `.env` files — only `.env.example` is tracked.

## Database Migrations & Seed Data

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

The seed script creates one user per role, 5 customers across all
types/statuses with follow-up notes, 8 products (some below minimum
stock so the low-stock UI has data), opening stock movements for every
product, and three example challans (draft, confirmed, cancelled). It's
idempotent for users/products/customers, though it skips re-creating
challans if any already exist.

## Running the App Locally

```bash
# Terminal 1 — backend (http://localhost:4000)
cd backend && npm run dev

# Terminal 2 — frontend (http://localhost:5173)
cd frontend && npm run dev
```

Log in at `http://localhost:5173` with any seeded account above.

Production build check:

```bash
cd backend && npm run build && npm start
cd frontend && npm run build && npm run preview
```

---

## Deployment

Deployed on free-tier hosting, as permitted by the brief (AWS was
optional/bonus). Database on Neon, backend on Render, frontend on
Vercel.

**Database (Neon)** — created a project, used the pooled connection
string, ran `npx prisma migrate deploy` once against it, then
`npm run prisma:seed` for demo data.

**Backend (Render)** — Web Service, root directory `backend/`. Build
command: `npm install && npx prisma generate && npm run build`. Start
command: `npm start`. Env vars: `DATABASE_URL` (Neon), `JWT_SECRET`
(fresh production secret), `JWT_EXPIRES_IN`, `PORT` (Render sets this),
`NODE_ENV=production`, `FRONTEND_URL` (the Vercel URL — must match
exactly, since CORS checks against it).

**Frontend (Vercel)** — New Project, root directory `frontend/`.
Framework preset Vite, build command `npm run build`, output directory
`dist`. Env var: `VITE_API_URL` set to the Render URL plus `/api`.

The one thing that silently breaks CORS: `FRONTEND_URL` on Render not
matching the real Vercel domain exactly (https://, no trailing slash).

## Postman Collection

Import both files from `postman/`:
- `FundsRoom.postman_collection.json` — every endpoint, organized into
  folders (Auth, Customers, Products & Inventory, Challans, Dashboard,
  Notifications, Users).
- `FundsRoom.postman_environment.json` — sets `baseUrl` to
  `http://localhost:4000/api` (swap for the live Render URL to test the
  deployed API), plus empty placeholders for `token`, `customerId`,
  `productId`, `challanId`, `notificationId`.

Run "Auth → Login as Admin" first — its test script writes the JWT into
the `token` variable automatically, and every other request sends it as
a Bearer token. "Create Customer", "Create Product" and "Create
Challan" similarly save their created IDs for the rest of the folder to
chain off.

---

## Assumptions & Design Decisions

- Draft challans are deleted-and-recreated from the UI rather than
  edited in place. The backend has a working `PUT /challans/:id` (and
  the Postman collection exercises it), but the frontend only exposes
  create/confirm/cancel/delete — a smaller, fully-working surface felt
  better than a half-featured inline editor.
- Cancelling a confirmed challan restocks it. The brief only required
  the confirm path to be transactional, but a cancel that didn't
  reverse stock would leave inventory numbers wrong, so it's
  implemented the same way — transactional, with real IN movements.
- Notifications are role-targeted, not broadcast to everyone. Low stock
  goes to Warehouse + Admin; challan events go to Sales + Warehouse +
  Accounts + Admin. Admin always gets a copy of everything.
- No global search bar in the top nav — each list page has its own
  working search against the real API instead of a decorative one.
- Money is stored as Decimal(12,2) and serialized as a string over the
  API (standard Prisma behavior); the frontend converts with Number()
  before formatting.

## Known Limitations

- No automated test suite (Jest/Vitest) — verified with a scripted
  end-to-end smoke test covering RBAC, CRUD and the challan/stock
  transaction edge cases, plus manual UI testing, not a committed test
  directory.
- `npm audit` flags a moderate advisory in esbuild/Vite's dev server
  (lets a malicious site proxy requests through it while running
  locally). Doesn't affect the production build or deployed app;
  fixing it needs a Vite 8 major upgrade.
- Notifications are polled every 30s rather than pushed, per the
  assignment's instruction to avoid WebSockets/Socket.IO — up to a
  30-second delay before the bell badge updates.
- The challan number scheme (`CH-<year>-<sequence>`) has a timestamp
  fallback for the unlikely case of a collision, but hasn't been
  load-tested under real concurrency.
- The Render free-tier backend spins down when idle — expect a
  30–50 second cold start on the first request after inactivity.

## Possible Future Improvements

- PDF export for challans (delivery note / invoice format)
- A returns/credit-note flow, separate from cancel, for partial returns
  against a confirmed challan
- Dockerfiles for the app itself (current compose file is just a
  convenience Postgres container for local dev)
- GitHub Actions for CI (typecheck + build on PR)
- Automated tests — Vitest for the frontend, Jest/Supertest for the
  backend

---

## Submission Checklist

- GitHub repository link — https://github.com/Anugill05/FundsRoom-Assignment
- Live frontend URL — https://funds-room-frontend1.vercel.app/
- Live backend API URL — https://fundsroom-backend1.onrender.com
- Test login credentials for all roles — see Test Credentials above
- Postman collection / API documentation — `postman/` folder
- README with setup & deployment instructions — this file
- Architecture explanation — see Architecture section
- Known limitations / incomplete parts — see Known Limitations section
