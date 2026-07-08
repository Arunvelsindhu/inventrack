# InvenTrack — Mini Inventory & Order Management System

A full-stack inventory and order management system for a small business, built with
**React**, **Node.js/Express**, and **MySQL**. Admin and Staff users manage products,
track stock, create customer orders, and monitor order progress with a complete audit trail.

---

## Tech Stack

| Layer     | Technology                                                        |
|-----------|--------------------------------------------------------------------|
| Frontend  | React 18, Vite, React Router, Tailwind CSS, Recharts, Axios       |
| Backend   | Node.js, Express.js, JWT auth, bcrypt                             |
| Database  | MySQL 8 (raw SQL via `mysql2`, no ORM)                             |

---

## Features

- **Authentication** — JWT login/logout, protected routes, role-based access (Admin / Staff), bcrypt password hashing.
- **Product Management** — Full CRUD, unique SKU enforcement, search, category/status filters, sortable columns, pagination.
- **Stock Management** — Add/reduce stock with a reason, full stock movement history, low-stock warnings, stock can never go negative (enforced in SQL and application logic).
- **Order Management** — Multi-product cart, automatic total calculation, atomic stock deduction inside a DB transaction, stock-availability checks before an order is accepted.
- **Order Status Workflow** — `Pending → Confirmed → Processing → Shipped → Delivered`, plus `Cancelled`. Cancelling restores stock exactly once (idempotency guarded by a `stock_restored` flag).
- **Dashboard** — Total products, total orders, total revenue, pending orders, low-stock count, revenue trend chart, orders-by-status chart, recent orders, low-stock list.
- **Audit Log** — Every product create/update/delete, stock adjustment, order creation, cancellation, and status change is recorded with who did it and when.
- **Backend-enforced permissions** — Every role restriction (e.g. Staff cannot delete products) is validated server-side, not just hidden in the UI.

---

## Project Structure

```
inventory-system/
├── backend/
│   ├── config/db.js              # MySQL connection pool
│   ├── controllers/              # Business logic for each resource
│   ├── middleware/                # auth (JWT), role (RBAC), error handling
│   ├── routes/                    # Express route definitions
│   ├── utils/audit.js             # Shared audit-log writer
│   ├── database/
│   │   ├── schema.sql             # Full DB schema (tables, constraints, indexes)
│   │   ├── seed.sql               # Sample seed data (2 users, 10 products)
│   │   └── runSeed.js             # Script to apply schema + seed
│   ├── server.js                  # App entry point
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/                   # Axios instance + grouped endpoint calls
│   │   ├── context/                # Auth + Toast context providers
│   │   ├── components/             # Layout, Modal, Pagination, StatusBadge, etc.
│   │   └── pages/                  # Login, Dashboard, Products, Orders, OrderCreate, AuditLog
│   └── .env.example
├── postman_collection.json
└── README.md   (this file)
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- MySQL 8 (or MariaDB 10.6+, which is wire-compatible)

### 1. Database Setup

```bash
cd backend/database
mysql -u root -p < schema.sql
mysql -u root -p < seed.sql
```

Or, once your `.env` is configured (step 2), simply run:

```bash
cd backend
npm run seed
```

This creates the `inventory_system` database, all tables, and seeds:
- **2 users**: 1 Admin, 1 Staff
- **10 sample products** across Electronics, Furniture, and Stationery

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# edit .env with your MySQL credentials and a strong JWT_SECRET
npm install
npm run seed     # applies schema + seed data (skip if done in step 1)
npm run dev       # starts on http://localhost:5000
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # starts on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## Demo Credentials

| Role  | Email                 | Password    |
|-------|------------------------|-------------|
| Admin | admin@inventory.com    | Admin@123   |
| Staff | staff@inventory.com    | Staff@123   |

---

## Database Schema (summary)

- **users** — id, name, email, password_hash, role (`admin`/`staff`), is_active
- **products** — id, name, sku (unique), category, price, stock_quantity, low_stock_limit, status
- **stock_movements** — full audit trail of every stock change (add / reduce / order_deduct / order_restore) with before/after quantities
- **orders** — id, order_number, customer details, status, total_amount, `stock_restored` flag (prevents double stock restoration on cancel)
- **order_items** — line items with a price/name/SKU snapshot taken at order time (so historical orders stay accurate even if a product is later edited)
- **audit_logs** — action_type, entity, description, performed_by, metadata (JSON), timestamp

See [`backend/database/schema.sql`](backend/database/schema.sql) for full DDL including constraints and indexes.

---

## How Key Business Rules Are Implemented

- **SKU uniqueness** — `UNIQUE` constraint at the DB level, plus a friendly duplicate check in `productController.js` before insert/update.
- **Stock never goes negative** — a `CHECK (stock_quantity >= 0)` constraint at the DB level, plus explicit application-level checks before any deduction, all inside row-locked transactions (`SELECT ... FOR UPDATE`).
- **Order creation + stock deduction is atomic** — `orderController.createOrder` wraps product lookup, stock check, order insert, order-item insert, and stock deduction in a single MySQL transaction. Any failure rolls back everything.
- **Cancelling an order twice does not double-restore stock** — the `orders.stock_restored` boolean is checked and set inside the same transaction that performs the restoration, so a second cancel request is a no-op for stock.
- **Staff cannot delete products via direct API calls** — enforced by the `allowRoles('admin')` middleware on the `DELETE /api/products/:id` route (and all other admin-only routes), independent of what the frontend UI shows or hides.

---

## API Overview

All endpoints are prefixed with `/api`. See [`postman_collection.json`](postman_collection.json) for a ready-to-import Postman collection covering every endpoint with example bodies.

| Method | Endpoint                          | Access        | Description                          |
|--------|-------------------------------------|---------------|---------------------------------------|
| POST   | /auth/login                        | Public        | Login, returns JWT                    |
| POST   | /auth/logout                       | Authenticated | Logs out + audit entry                |
| GET    | /auth/me                           | Authenticated | Current user profile                  |
| GET    | /products                          | Authenticated | List with search/filter/sort/paginate |
| GET    | /products/categories               | Authenticated | Distinct category list                |
| GET    | /products/:id                      | Authenticated | Single product                        |
| POST   | /products                          | Admin         | Create product                        |
| PUT    | /products/:id                      | Admin         | Update product                        |
| DELETE | /products/:id                      | Admin         | Delete product (blocked if it has order history) |
| PATCH  | /products/:id/stock                | Admin         | Add/reduce stock                      |
| GET    | /products/:id/stock-history        | Authenticated | Stock movement history                |
| GET    | /orders                            | Authenticated | List with search/filter/paginate      |
| GET    | /orders/:id                        | Authenticated | Order detail with items               |
| POST   | /orders                            | Authenticated | Create order (transactional)          |
| PATCH  | /orders/:id/status                 | Authenticated | Move status forward or cancel         |
| GET    | /dashboard/summary                  | Admin         | Dashboard metrics                     |
| GET    | /audit-logs                         | Admin         | Paginated audit trail                 |

---

## Notes & Assumptions

- Product deletion is blocked once a product has appeared in any order (to preserve historical order data); use "Set to inactive" instead. This is a deliberate data-integrity decision beyond the base spec.
- Staff can cancel an order only while it is still `Pending`; Admin can cancel at any point before `Delivered`. This matches the spec's staff permission of "update permitted order statuses."
- Order line items store a snapshot of product name/SKU/price at the time of purchase, so editing a product later never alters historical order records.
- The frontend hides admin-only actions from Staff users for a clean UX, but every permission is re-validated on the backend — the UI hiding is a convenience, not the security boundary.

---

## Author

**Arunvel R** — Task 2 Submission
