-- Order store of the orders Worker (Cloudflare D1, Workers Free plan).
-- Apply with: npx wrangler d1 migrations apply portfolio-orders --remote   (from workers/orders/)
--
-- Data minimisation: NO customer name, address, email or phone is stored here.
-- The shipping address travels once from the signed Stripe event straight to
-- Gelato and is never written to this database or to a log. What is kept is
-- what the pipeline needs to run and to answer "where is order X?":
-- references, products, amounts, statuses and the parcel tracking number.
-- Retention: decided by the legal agent (see README, "Retention"). The Worker
-- deletes nothing unless ORDER_RETENTION_DAYS is set.

CREATE TABLE IF NOT EXISTS orders (
  order_ref             TEXT PRIMARY KEY,          -- Stripe client_reference_id, e.g. "niton-1a2b3c4d"; also Gelato orderReferenceId
  store                 TEXT NOT NULL,             -- store slug
  livemode              INTEGER NOT NULL,          -- 1 = Stripe live mode, 0 = test mode
  stripe_session_id     TEXT NOT NULL UNIQUE,      -- cs_...
  stripe_payment_intent TEXT,                      -- pi_..., to match refunds
  status                TEXT NOT NULL CHECK (status IN (
                          'pending_payment', 'paid', 'draft_created', 'awaiting_owner',
                          'in_production', 'shipped', 'delivered', 'failed', 'cancelled', 'refunded')),
  currency              TEXT,
  amount_subtotal       INTEGER,                   -- minor units, from Stripe
  amount_shipping       INTEGER,
  amount_total          INTEGER,
  amount_refunded       INTEGER NOT NULL DEFAULT 0,
  amount_check          TEXT,                      -- 'ok' | 'mismatch' | 'unknown': Stripe subtotal vs catalog prices
  lines                 TEXT NOT NULL,             -- JSON [{id, variant, qty, product_uid, print_file}]; no personal data
  supplier              TEXT,                      -- 'gelato' or null (no automated fulfilment for this store)
  gelato_order_id       TEXT,
  gelato_status         TEXT,                      -- raw Gelato fulfillmentStatus, e.g. 'draft', 'printed'
  gelato_attempts       INTEGER NOT NULL DEFAULT 0,
  lock_until            INTEGER,                   -- unix seconds; a draft creation is in progress until then
  tracking              TEXT,                      -- JSON [{code, url, carrier}] from Gelato
  last_error            TEXT,                      -- short machine code only, never a supplier message
  file_fetches          INTEGER NOT NULL DEFAULT 0,
  first_file_fetch_at   INTEGER,                   -- when Gelato first downloaded a print file (measures fetch timing)
  synced_at             INTEGER,                   -- last status check with Gelato by the cron job
  created_at            INTEGER NOT NULL,          -- unix seconds
  updated_at            INTEGER NOT NULL,
  paid_at               INTEGER,
  supplier_created_at   INTEGER,
  shipped_at            INTEGER,
  delivered_at          INTEGER
);

CREATE INDEX IF NOT EXISTS orders_status ON orders (status, synced_at);
CREATE INDEX IF NOT EXISTS orders_payment_intent ON orders (stripe_payment_intent);

-- Stripe events that were fully handled (idempotency on the event id).
CREATE TABLE IF NOT EXISTS stripe_events (
  event_id    TEXT PRIMARY KEY,                    -- evt_...
  type        TEXT NOT NULL,
  order_ref   TEXT,
  received_at INTEGER NOT NULL
);

-- Status history of each order (audit trail). No personal data.
CREATE TABLE IF NOT EXISTS order_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_ref   TEXT NOT NULL,
  at          INTEGER NOT NULL,
  from_status TEXT,
  to_status   TEXT NOT NULL,
  source      TEXT NOT NULL,                       -- 'stripe' | 'gelato-webhook' | 'gelato-poll' | 'worker'
  note        TEXT                                 -- short machine code
);

CREATE INDEX IF NOT EXISTS order_events_ref ON order_events (order_ref, at);
