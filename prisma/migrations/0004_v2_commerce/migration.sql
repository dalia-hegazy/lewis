ALTER TABLE staff DROP CONSTRAINT staff_role_ck;
ALTER TABLE staff ADD CONSTRAINT staff_role_ck
  CHECK (role IN ('editor','publisher','dispatch','finance','reviewer','operator'));

-- One OTP table serves sign-in and step-up (fresh proof for publish, refund/coverage decisions).
ALTER TABLE otp_challenge
  ADD COLUMN purpose text NOT NULL DEFAULT 'login' CHECK (purpose IN ('login','step_up'));
DROP INDEX otp_challenge_ix1;
CREATE INDEX otp_challenge_ix1 ON otp_challenge (staff_id, purpose, created_at DESC);

CREATE INDEX staff_session_ix1 ON staff_session (staff_id);
CREATE INDEX staff_session_ix2 ON staff_session (expires_at);

-- Coin quote (B05 v2: optional 8 g 21K coin, kept separate from per-gram rates).
CREATE TABLE coin_rate (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL UNIQUE REFERENCES quote_batch(id),
  value_minor bigint NOT NULL CHECK (value_minor > 0),
  unit varchar(40) NOT NULL,
  source varchar(80) NOT NULL,
  observed_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  CHECK (expires_at > observed_at)
);
CREATE INDEX coin_rate_ix1 ON coin_rate (observed_at DESC, id);


CREATE TABLE buyer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  email_hash bytea NOT NULL UNIQUE,
  email_cipher bytea NOT NULL,
  verified_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  epoch integer NOT NULL DEFAULT 1 CHECK (epoch > 0)
);


CREATE TABLE buyer_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  buyer_id uuid REFERENCES buyer(id),
  secret_hash bytea NOT NULL UNIQUE,
  epoch integer NOT NULL DEFAULT 1,
  scope text NOT NULL CHECK (scope IN ('guest','buyer')),
  owner_ref uuid NOT NULL,
  last_seen timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  contact_hash bytea,
  contact_cipher bytea,
  contact_verified_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((scope = 'buyer') = (buyer_id IS NOT NULL)),
  CHECK ((contact_hash IS NULL) = (contact_cipher IS NULL))
);
CREATE INDEX buyer_session_ix1 ON buyer_session (buyer_id);
CREATE INDEX buyer_session_ix2 ON buyer_session (expires_at);
CREATE INDEX buyer_session_ix3 ON buyer_session (owner_ref);

CREATE TABLE cart (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  owner_hash bytea NOT NULL,
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  expires_at timestamptz NOT NULL,
  closed boolean NOT NULL DEFAULT false,
  buyer_id uuid REFERENCES buyer(id)
);
CREATE INDEX cart_ix1 ON cart (expires_at);
CREATE UNIQUE INDEX cart_ix2 ON cart (owner_hash) WHERE NOT closed;
CREATE INDEX cart_ix3 ON cart (buyer_id);

CREATE TABLE cart_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES cart(id),
  piece_id uuid NOT NULL REFERENCES piece(id),
  qty integer NOT NULL CHECK (qty BETWEEN 1 AND 99),
  UNIQUE (cart_id, piece_id)
);
CREATE INDEX cart_line_ix1 ON cart_line (piece_id);

CREATE TABLE stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  piece_id uuid NOT NULL UNIQUE REFERENCES piece(id),
  on_hand integer NOT NULL,
  held integer NOT NULL DEFAULT 0,
  low_at integer NOT NULL DEFAULT 0,
  version bigint NOT NULL DEFAULT 1,
  CHECK (on_hand >= held AND held >= 0 AND low_at >= 0 AND version > 0)
);

CREATE TABLE promotion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(32) NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{1,32}$'),
  kind text NOT NULL CHECK (kind IN ('bps','fixed')),
  value integer NOT NULL,
  min_minor bigint NOT NULL DEFAULT 0,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  max_uses integer NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  version bigint NOT NULL DEFAULT 1,
  CHECK (value > 0 AND (kind <> 'bps' OR value <= 10000)),
  CHECK (ends_at > starts_at AND min_minor >= 0 AND max_uses > 0)
);

CREATE TABLE shipping_policy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  zone varchar(90) NOT NULL,
  method varchar(90) NOT NULL,
  carrier varchar(80) NOT NULL,
  fee_minor bigint NOT NULL CHECK (fee_minor >= 0),
  cap_minor bigint NOT NULL CHECK (cap_minor > 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','active','rejected','retired')),
  created_by uuid NOT NULL REFERENCES staff(id),
  approved_by uuid REFERENCES staff(id),
  evidence_ref text NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (ends_at > starts_at),
  CHECK (approved_by IS NULL OR approved_by <> created_by),
  CHECK (state <> 'active' OR approved_by IS NOT NULL)
);
CREATE INDEX shipping_policy_ix1 ON shipping_policy (zone, state, starts_at, ends_at);

CREATE TABLE checkout_quote (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  cart_id uuid NOT NULL REFERENCES cart(id),
  revision bigint NOT NULL,
  policy_id uuid NOT NULL REFERENCES shipping_policy(id),
  digest bytea NOT NULL UNIQUE,
  totals jsonb NOT NULL CHECK (jsonb_typeof(totals) = 'object'),
  context_cipher bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX checkout_quote_ix1 ON checkout_quote (cart_id, revision, expires_at);

CREATE TABLE sale (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref varchar(20) NOT NULL UNIQUE,
  cart_id uuid NOT NULL UNIQUE REFERENCES cart(id),
  edition_id uuid NOT NULL REFERENCES edition(id),
  state text NOT NULL CHECK (state IN ('awaiting','review','confirmed','packing','shipped','delivered','cancelled','expired')),
  buyer_cipher bytea NOT NULL,
  policy_ref text NOT NULL,
  currency char(3) NOT NULL DEFAULT 'EGP',
  subtotal bigint NOT NULL,
  discount bigint NOT NULL,
  tax bigint NOT NULL,
  delivery bigint NOT NULL,
  total bigint NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  buyer_id uuid REFERENCES buyer(id),
  quote_id uuid NOT NULL UNIQUE REFERENCES checkout_quote(id),
  shipping_policy_id uuid NOT NULL REFERENCES shipping_policy(id),
  review_reason varchar(64),
  return_closure_ref text,
  CHECK (currency = 'EGP' AND subtotal > 0 AND discount BETWEEN 0 AND subtotal AND tax >= 0 AND delivery >= 0 AND total > 0),
  CHECK (total = subtotal - discount + tax + delivery),
  CHECK (expires_at > created_at AND version > 0),
  UNIQUE (edition_id, id)
);
CREATE INDEX sale_ix1 ON sale (edition_id);
CREATE INDEX sale_ix2 ON sale (state, expires_at);
CREATE INDEX sale_ix3 ON sale (buyer_id, created_at DESC, id);

CREATE TABLE sale_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL,
  sale_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  piece_id uuid NOT NULL REFERENCES piece(id),
  qty integer NOT NULL,
  unit_minor bigint NOT NULL,
  discount_minor bigint NOT NULL DEFAULT 0,
  pricing jsonb NOT NULL,
  FOREIGN KEY (edition_id, sale_id) REFERENCES sale (edition_id, id),
  FOREIGN KEY (edition_id, listing_id) REFERENCES listing (edition_id, id),
  UNIQUE (sale_id, listing_id),
  CHECK (qty BETWEEN 1 AND 99 AND unit_minor > 0 AND discount_minor >= 0),
  CHECK (jsonb_typeof(pricing) = 'object')
);
CREATE INDEX sale_line_ix1 ON sale_line (edition_id, listing_id);
CREATE INDEX sale_line_ix2 ON sale_line (piece_id);

CREATE TABLE hold (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  line_id uuid NOT NULL UNIQUE REFERENCES sale_line(id),
  state text NOT NULL CHECK (state IN ('active','released','consumed'))
);

CREATE TABLE stock_move (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_id uuid NOT NULL REFERENCES stock(id),
  sale_id uuid REFERENCES sale(id),
  cause_key text NOT NULL UNIQUE,
  physical_delta integer NOT NULL,
  held_delta integer NOT NULL,
  reason text NOT NULL,
  actor_id uuid REFERENCES staff(id),
  at_time timestamptz NOT NULL DEFAULT now(),
  CHECK (physical_delta <> 0 OR held_delta <> 0)
);
CREATE INDEX stock_move_ix1 ON stock_move (stock_id, at_time);
CREATE INDEX stock_move_ix2 ON stock_move (sale_id);

CREATE TABLE redemption (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL UNIQUE REFERENCES sale(id),
  promotion_id uuid NOT NULL REFERENCES promotion(id),
  state text NOT NULL CHECK (state IN ('held','used','released'))
);
CREATE INDEX redemption_ix1 ON redemption (promotion_id, state);

CREATE TABLE sale_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sale_id uuid NOT NULL REFERENCES sale(id),
  session_id uuid NOT NULL REFERENCES buyer_session(id),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  UNIQUE (sale_id, session_id)
);
CREATE INDEX sale_access_ix1 ON sale_access (session_id);

CREATE TABLE challenge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  session_id uuid NOT NULL REFERENCES buyer_session(id),
  purpose text NOT NULL CHECK (purpose IN ('signin','checkout','order_recovery')),
  contact_hash bytea NOT NULL,
  contact_cipher bytea NOT NULL,
  proof_hash bytea NOT NULL UNIQUE,
  sale_id uuid REFERENCES sale(id),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  CHECK (purpose <> 'order_recovery' OR sale_id IS NOT NULL)
);
CREATE INDEX challenge_ix1 ON challenge (expires_at);
CREATE INDEX challenge_ix2 ON challenge (session_id, created_at DESC);

CREATE TABLE attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sale_id uuid NOT NULL REFERENCES sale(id),
  provider text NOT NULL,
  merchant_ref text NOT NULL UNIQUE,
  external_ref text,
  state text NOT NULL CHECK (state IN ('created','pending','unknown','authorized','captured','declined','voided','disputed')),
  amount bigint NOT NULL,
  currency char(3) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  intent_ref text,
  gateway_order_ref text,
  -- Sealed hosted-checkout destination (contains the intention client secret): lets a replayed
  -- X08 resume the same payment without creating a second one. Never logged.
  handoff_cipher bytea,
  checks integer NOT NULL DEFAULT 0,
  UNIQUE (provider, external_ref),
  CHECK (amount > 0 AND currency = 'EGP')
);
CREATE INDEX attempt_ix1 ON attempt (sale_id);
CREATE INDEX attempt_ix2 ON attempt (state, updated_at);
CREATE UNIQUE INDEX attempt_ix3 ON attempt (sale_id) WHERE state IN ('created','pending','unknown','authorized');
CREATE INDEX attempt_ix4 ON attempt (provider, intent_ref);
CREATE INDEX attempt_ix5 ON attempt (provider, gateway_order_ref);

CREATE TABLE receipt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_key text NOT NULL,
  attempt_id uuid REFERENCES attempt(id),
  merchant_ref text NOT NULL,
  digest char(64) NOT NULL,
  state text NOT NULL CHECK (state IN ('received','applied','review','ignored')),
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, event_key)
);
CREATE INDEX receipt_ix1 ON receipt (attempt_id);
CREATE INDEX receipt_ix2 ON receipt (state, received_at);

CREATE TABLE gateway_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  attempt_id uuid NOT NULL REFERENCES attempt(id),
  provider_tx text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('capture','authorization','void','refund','dispute')),
  phase text NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL CHECK (currency = 'EGP'),
  provider_at timestamptz NOT NULL,
  receipt_id uuid REFERENCES receipt(id),
  evidence_ref text NOT NULL,
  UNIQUE (attempt_id, provider_tx, kind, phase)
);
CREATE INDEX gateway_event_ix1 ON gateway_event (attempt_id, created_at);

CREATE TABLE return_case (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  line_id uuid NOT NULL REFERENCES sale_line(id),
  qty integer NOT NULL CHECK (qty > 0),
  reason_code text NOT NULL,
  state text NOT NULL CHECK (state IN ('requested','approved','rejected','received','inspected','closed')),
  evidence_ref text,
  restocked_qty integer CHECK (restocked_qty >= 0),
  version integer NOT NULL DEFAULT 1
);
CREATE INDEX return_case_ix1 ON return_case (line_id);
CREATE INDEX return_case_ix2 ON return_case (state);

CREATE TABLE refund (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  attempt_id uuid NOT NULL REFERENCES attempt(id),
  case_id uuid REFERENCES return_case(id),
  requested_by uuid NOT NULL REFERENCES staff(id),
  approved_by uuid REFERENCES staff(id),
  amount bigint NOT NULL,
  reason text NOT NULL,
  state text NOT NULL CHECK (state IN ('requested','pending','unknown','succeeded','failed','rejected')),
  merchant_ref text NOT NULL UNIQUE,
  provider_ref text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (amount > 0 AND requested_by IS DISTINCT FROM approved_by),
  CHECK (state IN ('requested','rejected') OR approved_by IS NOT NULL)
);
CREATE INDEX refund_ix1 ON refund (attempt_id, state);
CREATE INDEX refund_ix2 ON refund (case_id);
CREATE INDEX refund_ix3 ON refund (requested_by);
CREATE INDEX refund_ix4 ON refund (approved_by);
CREATE INDEX refund_ix5 ON refund (state, updated_at);

CREATE TABLE command_key (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  principal_hash bytea NOT NULL,
  operation text NOT NULL,
  key_hash bytea NOT NULL,
  body_hash bytea NOT NULL,
  resource_id uuid,
  status_code integer CHECK (status_code BETWEEN 100 AND 599),
  expires_at timestamptz NOT NULL,
  UNIQUE (principal_hash, operation, key_hash)
);
CREATE INDEX command_key_ix1 ON command_key (expires_at);

CREATE TABLE settlement_row (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  provider text NOT NULL,
  statement_ref text NOT NULL,
  line_ref text NOT NULL,
  attempt_id uuid REFERENCES attempt(id),
  kind text NOT NULL,
  gross bigint NOT NULL,
  fee bigint NOT NULL,
  currency char(3) NOT NULL CHECK (currency = 'EGP'),
  booked_on date NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('matched','open','resolved')),
  resolved_by uuid REFERENCES staff(id),
  evidence_ref text,
  UNIQUE (provider, statement_ref, line_ref)
);
CREATE INDEX settlement_row_ix1 ON settlement_row (attempt_id);
CREATE INDEX settlement_row_ix2 ON settlement_row (outcome, booked_on);

-- ---------------------------------------------------------------- carrier operations (D157, D164)
CREATE TABLE shipping_booking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sale_id uuid NOT NULL REFERENCES sale(id),
  policy_id uuid NOT NULL REFERENCES shipping_policy(id),
  booking_ref text NOT NULL UNIQUE,
  carrier_ref text,
  parcel_ref text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('manual','api')),
  state text NOT NULL CHECK (state IN ('queued','pending','unknown','confirmed','failed','cancelled')),
  version integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX shipping_booking_ix1 ON shipping_booking (sale_id) WHERE state IN ('queued','pending','unknown','confirmed');
CREATE INDEX shipping_booking_ix2 ON shipping_booking (state, created_at);

CREATE TABLE shipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sale_id uuid NOT NULL UNIQUE REFERENCES sale(id),
  carrier text NOT NULL,
  tracking_cipher bytea NOT NULL,
  state text NOT NULL CHECK (state IN ('booked','shipped','delivered','exception','returned')),
  evidence_ref text,
  booking_id uuid NOT NULL UNIQUE REFERENCES shipping_booking(id),
  version integer NOT NULL DEFAULT 1
);

CREATE TABLE shipping_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  shipment_id uuid NOT NULL REFERENCES shipment(id),
  event_key text NOT NULL,
  state text NOT NULL,
  source text NOT NULL CHECK (source IN ('manual','carrier')),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  evidence_ref text,
  actor_id uuid REFERENCES staff(id),
  UNIQUE (shipment_id, event_key)
);
CREATE INDEX shipping_event_ix1 ON shipping_event (shipment_id, occurred_at);

CREATE TABLE shipping_case (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  shipment_id uuid NOT NULL REFERENCES shipment(id),
  kind text NOT NULL CHECK (kind IN ('failed_delivery','loss','damage','return_to_sender')),
  owner_id uuid NOT NULL REFERENCES staff(id),
  state text NOT NULL CHECK (state IN ('open','closed')),
  evidence_ref text NOT NULL,
  closure_ref text,
  version integer NOT NULL DEFAULT 1,
  CHECK (state <> 'closed' OR closure_ref IS NOT NULL)
);
CREATE UNIQUE INDEX shipping_case_ix1 ON shipping_case (shipment_id, kind) WHERE state = 'open';
CREATE INDEX shipping_case_ix2 ON shipping_case (owner_id, state);

-- ---------------------------------------------------------------- messaging, consent 
-- Durable message command. No secrets and no addresses: the worker resolves recipient_ref.
CREATE TABLE outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  event_key text NOT NULL UNIQUE,
  subject_id uuid NOT NULL,
  kind varchar(48) NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email','sms')),
  recipient_ref text,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','accepted','failed','dead','suppressed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  due_at timestamptz NOT NULL DEFAULT now(),
  provider_ref text,
  last_error varchar(64),
  version integer NOT NULL DEFAULT 1
);
CREATE INDEX outbox_ix1 ON outbox (state, due_at);

CREATE TABLE consent_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  subject_hash bytea NOT NULL,
  purpose text NOT NULL,
  action text NOT NULL CHECK (action IN ('agree','withdraw')),
  policy_ref text NOT NULL,
  happened_at timestamptz NOT NULL,
  evidence_ref text NOT NULL
);
CREATE INDEX consent_event_ix1 ON consent_event (subject_hash, purpose, happened_at);

CREATE TABLE subscription (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  contact_hash bytea NOT NULL,
  address_cipher bytea NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('news','price_alert')),
  rule jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(rule) = 'object'),
  rule_hash bytea NOT NULL,
  state text NOT NULL CHECK (state IN ('pending','active','withdrawn')),
  evidence_ref text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  UNIQUE (contact_hash, purpose, rule_hash)
);
CREATE INDEX subscription_ix1 ON subscription (state, purpose);

CREATE TABLE wish (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  owner_hash bytea NOT NULL,
  piece_id uuid NOT NULL REFERENCES piece(id),
  saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_hash, piece_id)
);
CREATE INDEX wish_ix1 ON wish (owner_hash, saved_at);

CREATE TABLE fit_option (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  edition_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  family varchar(90) NOT NULL,
  system varchar(20) NOT NULL,
  size_code varchar(20) NOT NULL,
  diameter_mm numeric(12,6) CHECK (diameter_mm > 0),
  FOREIGN KEY (edition_id, listing_id) REFERENCES listing (edition_id, id),
  UNIQUE (listing_id),
  UNIQUE (edition_id, family, system, size_code)
);

CREATE TABLE experience (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  edition_id uuid NOT NULL REFERENCES edition(id),
  kind text NOT NULL CHECK (kind IN ('home','look','stores','help','sizes','reviews')),
  slug varchar(90) NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  rank integer NOT NULL DEFAULT 0 CHECK (rank >= 0),
  asset_id uuid REFERENCES asset(id),
  UNIQUE (edition_id, kind, slug),
  UNIQUE (edition_id, id)
);
CREATE INDEX experience_ix1 ON experience (edition_id, kind, rank);

CREATE TABLE look_pin (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  edition_id uuid NOT NULL,
  experience_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  x numeric(12,6) NOT NULL CHECK (x BETWEEN 0 AND 1),
  y numeric(12,6) NOT NULL CHECK (y BETWEEN 0 AND 1),
  rank integer NOT NULL CHECK (rank >= 0),
  FOREIGN KEY (edition_id, experience_id) REFERENCES experience (edition_id, id),
  FOREIGN KEY (edition_id, listing_id) REFERENCES listing (edition_id, id),
  UNIQUE (experience_id, rank),
  UNIQUE (experience_id, listing_id)
);

CREATE TABLE review (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  line_id uuid NOT NULL UNIQUE REFERENCES sale_line(id),
  stars integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  alias varchar(40) NOT NULL CHECK (length(trim(alias)) > 0),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  state text NOT NULL CHECK (state IN ('pending','approved','hidden','withdrawn')),
  consent_at timestamptz,
  moderator_id uuid REFERENCES staff(id),
  version integer NOT NULL DEFAULT 1,
  CHECK (state = 'withdrawn' OR consent_at IS NOT NULL)
);
CREATE INDEX review_ix1 ON review (state, created_at);
