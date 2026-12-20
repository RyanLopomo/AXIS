CREATE TABLE administrators (
  id uuid PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL,
  totp_secret text NOT NULL, last_totp_counter bigint NOT NULL DEFAULT -1,
  active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE password_history (
  administrator_id uuid NOT NULL REFERENCES administrators(id), password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY, administrator_id uuid NOT NULL REFERENCES administrators(id),
  expires_at timestamptz NOT NULL, authenticated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz
);
CREATE INDEX sessions_administrator ON sessions(administrator_id);
CREATE TABLE rate_limits (key text PRIMARY KEY, count integer NOT NULL, reset_at timestamptz NOT NULL);
CREATE TABLE products (
  id uuid PRIMARY KEY, slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  data jsonb NOT NULL, published_data jsonb, position integer NOT NULL DEFAULT 0,
  revision integer NOT NULL DEFAULT 1, archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_public ON products(position, id) WHERE published_data IS NOT NULL AND archived_at IS NULL;
CREATE TABLE site_settings (
  key text PRIMARY KEY, draft jsonb NOT NULL, published jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE revisions (
  id uuid PRIMARY KEY, resource text NOT NULL, resource_id text NOT NULL, data jsonb NOT NULL,
  administrator_id uuid REFERENCES administrators(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX revisions_resource ON revisions(resource,resource_id,created_at DESC);
CREATE TABLE media (
  id uuid PRIMARY KEY, object_key text NOT NULL UNIQUE, name text NOT NULL, mime text NOT NULL,
  size integer NOT NULL CHECK(size > 0), sha256 text NOT NULL CHECK(length(sha256)=64),
  alt text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE customers (
  id uuid PRIMARY KEY, email text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE orders (
  id uuid PRIMARY KEY, customer_id uuid NOT NULL REFERENCES customers(id),
  idempotency_key uuid NOT NULL UNIQUE, request_hash text NOT NULL, access_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','approved','declined','cancelled','expired','partially_refunded','refunded','disputed','chargeback')),
  amount integer NOT NULL CHECK(amount > 0), currency text NOT NULL CHECK(currency='BRL'),
  refunded_amount integer NOT NULL DEFAULT 0 CHECK(refunded_amount >= 0 AND refunded_amount <= amount),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_created ON orders(created_at DESC);
CREATE INDEX orders_customer ON orders(customer_id);
CREATE TABLE order_items (
  order_id uuid NOT NULL REFERENCES orders(id), product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  name text NOT NULL, amount integer NOT NULL CHECK(amount > 0), snapshot jsonb NOT NULL,
  PRIMARY KEY(order_id,product_id)
);
CREATE INDEX order_items_product ON order_items(product_id);
CREATE TABLE payments (
  id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders(id),
  provider text NOT NULL CHECK(provider IN ('stripe','mercadopago')), remote_id text,
  status text NOT NULL DEFAULT 'creating', checkout_url text, last_error text,
  amount integer NOT NULL CHECK(amount > 0), refunded_amount integer NOT NULL DEFAULT 0,
  paid_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider,remote_id), UNIQUE(order_id,provider)
);
CREATE TABLE payment_events (
  provider text NOT NULL, event_id text NOT NULL, payment_id uuid REFERENCES payments(id),
  type text NOT NULL, result text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(provider,event_id)
);
ALTER TABLE payments ADD COLUMN checkout_id text;
ALTER TABLE orders ADD COLUMN settled_payment_id uuid REFERENCES payments(id);
CREATE TABLE order_history (
  id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders(id), previous_status text,
  status text NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_history_order ON order_history(order_id,created_at);
CREATE TABLE refunds (
  id uuid PRIMARY KEY, payment_id uuid NOT NULL REFERENCES payments(id),
  idempotency_key uuid NOT NULL UNIQUE, amount integer NOT NULL CHECK(amount > 0),
  status text NOT NULL DEFAULT 'pending', remote_id text, administrator_id uuid NOT NULL REFERENCES administrators(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE product_versions (
  id uuid PRIMARY KEY, product_id uuid NOT NULL REFERENCES products(id), version text NOT NULL,
  object_key text NOT NULL CHECK(object_key LIKE 'installers/%'), sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
  available boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(product_id,version)
);
CREATE TABLE entitlements (
  id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders(id), product_id uuid NOT NULL REFERENCES products(id),
  revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id,product_id)
);
CREATE TABLE download_logs (
  id uuid PRIMARY KEY, entitlement_id uuid NOT NULL REFERENCES entitlements(id),
  version_id uuid NOT NULL REFERENCES product_versions(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE access_recovery (
  token_hash text PRIMARY KEY, customer_id uuid NOT NULL REFERENCES customers(id),
  expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE email_outbox (
  id uuid PRIMARY KEY, recipient text NOT NULL, payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE TABLE licenses (
  id uuid PRIMARY KEY, entitlement_id uuid NOT NULL UNIQUE REFERENCES entitlements(id),
  external_id text UNIQUE, status text NOT NULL DEFAULT 'integration_pending',
  expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY, administrator_id uuid REFERENCES administrators(id),
  action text NOT NULL, resource text NOT NULL, detail jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created ON audit_logs(created_at DESC);
CREATE FUNCTION prevent_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Audit records are append-only'; END $$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION prevent_audit_change();
