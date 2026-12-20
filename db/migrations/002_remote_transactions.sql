ALTER TABLE orders ADD COLUMN settled_remote_id text;
CREATE TABLE remote_transactions (
  provider text NOT NULL CHECK(provider IN ('stripe','mercadopago')), remote_id text NOT NULL,
  payment_id uuid NOT NULL REFERENCES payments(id), status text NOT NULL,
  amount integer NOT NULL CHECK(amount>0), refunded_amount integer NOT NULL DEFAULT 0 CHECK(refunded_amount>=0 AND refunded_amount<=amount),
  additional_charge boolean NOT NULL DEFAULT false, paid_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(provider,remote_id)
);
CREATE INDEX remote_transactions_payment ON remote_transactions(payment_id);
