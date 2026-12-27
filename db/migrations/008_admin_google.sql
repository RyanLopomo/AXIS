-- Login administrativo com Google, pedido pelo proprietário em 23/12/2026.
-- google_email: conta autorizada pelo terminal (npm.cmd run admin:google).
-- google_sub: identificador fixo da conta no Google, gravado no primeiro acesso;
-- a partir daí só ele vale, mesmo que o e-mail mude. A senha continua existindo.
ALTER TABLE administrators ADD COLUMN google_email text UNIQUE;
ALTER TABLE administrators ADD COLUMN google_sub text UNIQUE;
-- Prazo do primeiro acesso: autorização sem uso não fica aberta para sempre.
ALTER TABLE administrators ADD COLUMN google_link_until timestamptz;
ALTER TABLE administrators ADD CONSTRAINT administrators_google_link CHECK (google_sub IS NULL OR google_email IS NOT NULL);
