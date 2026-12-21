-- Minijogo da garra: uma jogada grátis por pessoa, prêmio sorteado no servidor.
-- Prêmios, chances e ativação ficam a cargo do painel admin (desligado por padrão).

CREATE TABLE game_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  -- Peso de "não foi desta vez" no sorteio, comparado ao peso de cada prêmio.
  miss_weight integer NOT NULL DEFAULT 0 CHECK (miss_weight >= 0 AND miss_weight <= 1000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO game_settings(id) VALUES (true);

CREATE TABLE game_prizes (
  id uuid PRIMARY KEY,
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 60),
  discount_percent integer NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
  weight integer NOT NULL CHECK (weight >= 0 AND weight <= 1000000),
  valid_days integer NOT NULL DEFAULT 7 CHECK (valid_days BETWEEN 1 AND 365),
  color text NOT NULL DEFAULT '#22d3ee' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE game_plays (
  id uuid PRIMARY KEY,
  -- Hash do identificador do aparelho (cookie HttpOnly). Uma jogada por aparelho.
  player_hash text NOT NULL UNIQUE,
  prize_id uuid REFERENCES game_prizes(id) ON DELETE RESTRICT,
  -- Cópia do prêmio no momento do sorteio: mudanças posteriores no painel não alteram o resultado.
  prize_snapshot jsonb,
  claim_hash text UNIQUE,
  claim_expires_at timestamptz,
  claimed_by uuid UNIQUE REFERENCES customers(id),
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((prize_id IS NULL) = (prize_snapshot IS NULL)),
  CHECK (prize_id IS NOT NULL OR claim_hash IS NULL)
);
CREATE INDEX game_plays_created_at ON game_plays(created_at);
