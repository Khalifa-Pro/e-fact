-- E-FACT — schéma PostgreSQL
-- Montants en FCFA (XOF) : entiers, sans décimales.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         text NOT NULL UNIQUE,           -- 9 chiffres, sans indicatif (ex. 772458109)
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shops (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name              text NOT NULL,
  owner_name        text NOT NULL,
  phone             text NOT NULL,
  email             text,
  address           text,
  logo              text,                        -- data URL (PNG/JPG, 2 Mo max)
  invoice_prefix    text NOT NULL DEFAULT 'FAC-',
  next_invoice_seq  integer NOT NULL DEFAULT 1,
  next_receipt_seq  integer NOT NULL DEFAULT 1,
  due_days          integer NOT NULL DEFAULT 7,
  default_note      text NOT NULL DEFAULT 'Merci pour votre confiance.',
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clients (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id    uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name       text NOT NULL,
  phone      text,
  address    text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clients_shop_idx ON clients(shop_id, lower(name));

CREATE TABLE IF NOT EXISTS products (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id    uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name       text NOT NULL,
  price      integer NOT NULL CHECK (price >= 0),
  archived   boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_shop_idx ON products(shop_id, lower(name));

CREATE TABLE IF NOT EXISTS invoices (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id        uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  client_id      uuid REFERENCES clients(id) ON DELETE SET NULL,
  number         text NOT NULL,                  -- ex. FAC-2025-043
  client_name    text NOT NULL,                  -- copie figée au moment de l'émission
  client_phone   text,
  client_address text,
  issue_date     date NOT NULL DEFAULT current_date,
  due_date       date,
  note           text,
  subtotal       integer NOT NULL CHECK (subtotal >= 0),
  discount       integer NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total          integer NOT NULL CHECK (total >= 0),
  cancelled_at   timestamptz,
  share_token    text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),  -- lien public du PDF
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, number),
  CHECK (discount <= subtotal)
);
CREATE INDEX IF NOT EXISTS invoices_shop_date_idx ON invoices(shop_id, issue_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS invoices_client_idx ON invoices(client_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id  uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  name        text NOT NULL,
  unit_price  integer NOT NULL CHECK (unit_price >= 0),
  qty         integer NOT NULL CHECK (qty > 0),
  line_total  integer NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS invoice_items_invoice_idx ON invoice_items(invoice_id, position);

CREATE TABLE IF NOT EXISTS payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id     uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount         integer NOT NULL CHECK (amount > 0),
  method         text NOT NULL CHECK (method IN ('cash','wave','orange_money','bank','other')),
  paid_on        date NOT NULL DEFAULT current_date,
  reference      text,
  note           text,
  receipt_number text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_invoice_idx ON payments(invoice_id, paid_on);

/* Carnet mensuel : facture « ouverte » qu'on complète jour après jour, puis qu'on clôture en fin de période. */
ALTER TABLE invoices      ADD COLUMN IF NOT EXISTS is_open      boolean NOT NULL DEFAULT false;
ALTER TABLE invoices      ADD COLUMN IF NOT EXISTS period_start date;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS entry_date   date;      -- jour de la prise (carnet mensuel)
ALTER TABLE products      ADD COLUMN IF NOT EXISTS image        text;      -- data URL JPEG/PNG/WebP (≈ 320 px)
ALTER TABLE products      ADD COLUMN IF NOT EXISTS image_v      integer NOT NULL DEFAULT 0;
ALTER TABLE shops         ADD COLUMN IF NOT EXISTS brand_color  text NOT NULL DEFAULT '#344d59';
-- Un seul carnet ouvert à la fois par client.
CREATE UNIQUE INDEX IF NOT EXISTS invoices_one_open_per_client ON invoices(client_id) WHERE is_open AND cancelled_at IS NULL;

-- Vue : facture + montant payé + statut calculé (recréée à chaque migration : le schéma de `invoices` peut évoluer).
DROP VIEW IF EXISTS invoice_overview;
CREATE VIEW invoice_overview AS
SELECT
  i.*,
  COALESCE(p.paid, 0)::integer AS paid,
  (i.total - COALESCE(p.paid, 0))::integer AS balance,
  CASE
    WHEN i.cancelled_at IS NOT NULL THEN 'cancelled'
    WHEN i.is_open THEN 'open'
    WHEN i.total - COALESCE(p.paid, 0) <= 0 THEN 'paid'
    WHEN i.due_date IS NOT NULL AND i.due_date < current_date THEN 'overdue'
    WHEN COALESCE(p.paid, 0) > 0 THEN 'partial'
    ELSE 'unpaid'
  END AS status
FROM invoices i
LEFT JOIN (SELECT invoice_id, SUM(amount) AS paid FROM payments GROUP BY invoice_id) p
  ON p.invoice_id = i.id;

/* ======================================================================================
   Abonnement : essai de 14 jours, puis 3 000 FCFA / mois
   ====================================================================================== */

ALTER TABLE shops ADD COLUMN IF NOT EXISTS trial_ends_at  timestamptz NOT NULL DEFAULT (now() + interval '14 days');
ALTER TABLE shops ADD COLUMN IF NOT EXISTS paid_until     timestamptz;            -- fin de la période payée
ALTER TABLE shops ADD COLUMN IF NOT EXISTS suspended_at   timestamptz;            -- suspension décidée par l'administrateur
ALTER TABLE shops ADD COLUMN IF NOT EXISTS suspended_note text;

CREATE TABLE IF NOT EXISTS subscription_payments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id       uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  amount        integer NOT NULL CHECK (amount > 0),
  months        integer NOT NULL DEFAULT 1 CHECK (months BETWEEN 1 AND 12),
  method        text NOT NULL CHECK (method IN ('wave','orange_money','admin_gift')),
  reference     text NOT NULL,                  -- n° de transaction Wave / Orange Money
  payer_phone   text,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  reject_reason text,
  period_start  timestamptz,
  period_end    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid
);
CREATE INDEX IF NOT EXISTS sub_payments_shop_idx ON subscription_payments(shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sub_payments_status_idx ON subscription_payments(status, created_at);
-- Une même transaction Mobile Money ne peut pas servir deux fois.
CREATE UNIQUE INDEX IF NOT EXISTS sub_payments_ref_uniq ON subscription_payments(method, lower(reference)) WHERE status <> 'rejected';

/* ======================================================================================
   Espace administrateur (totalement séparé des comptes commerçants)
   ====================================================================================== */

CREATE TABLE IF NOT EXISTS admins (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL UNIQUE,
  password_hash   text NOT NULL,
  totp_secret     text NOT NULL,                -- base32 ; double authentification obligatoire
  totp_last_step  bigint NOT NULL DEFAULT 0,    -- anti-rejeu : un code ne sert qu'une fois
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id     uuid NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  ip           text,
  user_agent   text
);
CREATE INDEX IF NOT EXISTS admin_sessions_admin_idx ON admin_sessions(admin_id);

CREATE TABLE IF NOT EXISTS admin_audit (
  id         bigserial PRIMARY KEY,
  admin_id   uuid REFERENCES admins(id) ON DELETE SET NULL,
  admin_email text,
  action     text NOT NULL,
  shop_id    uuid,
  detail     jsonb,
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_audit_idx ON admin_audit(created_at DESC);
