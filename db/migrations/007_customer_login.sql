-- Login de cliente com Google e descontos ganhos no minijogo.

ALTER TABLE customers ADD COLUMN google_sub text UNIQUE;

CREATE TABLE customer_sessions (
  id uuid PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX customer_sessions_customer ON customer_sessions(customer_id);

-- Um desconto por jogada premiada; usado uma única vez, em um pedido.
CREATE TABLE customer_discounts (
  id uuid PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  play_id uuid NOT NULL UNIQUE REFERENCES game_plays(id) ON DELETE RESTRICT,
  label text NOT NULL,
  percent integer NOT NULL CHECK (percent BETWEEN 1 AND 90),
  expires_at timestamptz NOT NULL,
  used_order_id uuid UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((used_order_id IS NULL) = (used_at IS NULL))
);
CREATE INDEX customer_discounts_customer ON customer_discounts(customer_id);
