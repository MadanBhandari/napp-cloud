# nApp Offline-to-Cloud Sync Architecture

This document defines where data is stored, how writes flow in both the **offline Tauri client** (`napp_kirana.db`) and **nApp Cloud** (`PostgreSQL`), and exactly what syncs between them.

---

## 1. Where Data Lives (Source of Truth)

| Layer | Database | Purpose | Scope |
| :--- | :--- | :--- | :--- |
| **Client App (Tauri v2)** | SQLite (`napp_kirana.db`) | Instant, offline-first POS billing, FEFO stock deduction, and Khata updates. | Single `business_id` (terminal) |
| **Cloud App (nApp Cloud)** | PostgreSQL (`napp_cloud`) | Multi-tenant SaaS dashboard, catalog management, cross-device reporting, and backup. | Multi-tenant (`business_id` on every table) |

---

## 2. How to Save Data to the DB (Write Rules)

### A. In the Client App (Offline-First Writes)

1. **Never block on the network.** Checkout (`process_sale_checkout`), Khata payments, and carton stock-ins write directly to local SQLite inside a single transaction.
2. **Atomic Outbox Pattern:** In the **same SQLite transaction** as the local write, insert a row into `sync_outbox` with `status = 'PENDING'` and a globally unique `entity_uid` (e.g., `inv-2083/84-T1-00012`).
3. **Sync Trigger:** A background worker (or manual **Sync Now** button in Settings) calls the Rust `sync_now` command to push pending rows and pull cloud updates.

### B. In nApp Cloud (PostgreSQL Multi-Tenant Writes)

1. **Strict Tenant Isolation:** Every query and mutation filters or inserts by `business_id`.
2. **Bearer Token Authentication:** Each POS terminal authenticates using a `sync_api_token` stored on the `businesses` table (or a dedicated `business_devices` table). The sync endpoints resolve `business_id` strictly from that token—never trusting a `business_id` passed in the request body.
3. **Idempotent Upserts:** `POST /v1/sync/push` uses `entity_uid` (`sync_uid` column in PostgreSQL) with `ON CONFLICT DO NOTHING` / `DO UPDATE` so retried batches after a dropped connection never duplicate invoices or Khata entries.

---

## 3. What Syncs & Conflict Strategy

| Entity | Direction | Conflict Strategy | Notes |
| :--- | :--- | :--- | :--- |
| `invoices` & `invoice_items` | **Client → Cloud** | Append-only (Immutable) | Voids are separate reversal events, never overwrites. |
| `khata_customers` | **Bidirectional** | Cloud wins on profile; append-only on balance | Balance is derived from `khata_entries`. |
| `khata_entries` | **Client → Cloud** | Append-only Ledger | Synced as `CREDIT_SALE` or `PAYMENT` events. |
| `stock_batches` | **Client ↔ Cloud** | Ledger / Batch Upsert | Local FEFO deductions stay authoritative offline. |
| `products` & `product_units` | **Cloud → Client** | Cloud (Owner) Wins | Pulled via `updated_at > last_pulled_cursor`. |
| `businesses` (`shop_settings`) | **Cloud → Client** | Cloud Wins | Syncs PAN/VAT mode, tax rate, and feature flags. |

---

## 4. API Endpoints Contract

* **`POST /api/sync/push`**
  * Header: `Authorization: Bearer <sync_api_token>`, `X-Device-Id: <device_id>`
  * Body: `{ changes: [{ id, entity_type, entity_uid, operation, payload }] }`
  * Response: `{ accepted_uids: string[], server_time: string }`
* **`GET /api/sync/pull?since=<ISO_TIMESTAMP>`**
  * Header: `Authorization: Bearer <sync_api_token>`, `X-Device-Id: <device_id>`
  * Response: `{ next_cursor: string, products: [...], customers: [...] }`

---

## 5. Step-by-Step Sync Loop

1. Operator completes a bill in `billings.tsx` → Rust `process_sale_checkout` writes `invoices`, `invoice_items`, deducts FEFO `stock_batches`, and inserts `sync_outbox` (`PENDING`) atomically.
2. When internet is available, client calls `invoke("sync_now", { config })`.
3. Rust pushes up to 50 `PENDING` rows to `/api/sync/push`.
4. Cloud validates the Bearer token → resolves `business_id` → upserts into PostgreSQL → returns `accepted_uids`.
5. Rust marks `accepted_uids` as `SYNCED` in local `sync_outbox`.
6. Rust calls `GET /api/sync/pull?since=<last_pulled_cursor>`, upserts updated `products` into SQLite, and advances `sync_state.last_pulled_cursor`.