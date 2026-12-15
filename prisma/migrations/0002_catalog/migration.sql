-- Catalog, pricing, media, rates, audit and work-queue tables.
-- Taken as-is from the design's 01-storefront.sql (staff and staff_session are in 0001).
-- Do NOT let `prisma migrate dev` regenerate this: Prisma cannot express the CHECK
-- constraints, the partial unique index on edition, or the full-text GIN index.

-- Internal / Version the whole storefront. A working copy becomes an immutable published edition.
CREATE TABLE edition (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state text NOT NULL,
  revision bigint NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES staff(id),
  manifest_hash text,
  approval_ref text,
  published_by uuid REFERENCES staff(id),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state IN ('draft','live','retired')),
  CHECK (revision > 0),
  CHECK (state='draft' OR (approval_ref IS NOT NULL AND manifest_hash IS NOT NULL AND published_by IS NOT NULL AND published_at IS NOT NULL))
);
CREATE UNIQUE INDEX edition_ix1 ON edition (state) WHERE state IN ('draft','live');
CREATE INDEX edition_ix2 ON edition (created_by);
CREATE INDEX edition_ix3 ON edition (published_by);

-- Internal / Permanent SKU and emergency withdrawal flag across all editions.
CREATE TABLE piece (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku varchar(48) NOT NULL UNIQUE,
  blocked boolean NOT NULL DEFAULT false,
  version bigint NOT NULL DEFAULT 1,
  CHECK (sku ~ '^[A-Z0-9-]{1,48}$'),
  CHECK (version > 0)
);

-- Public on release / One category or collection within an edition.
CREATE TABLE grouping (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES edition(id),
  kind text NOT NULL,
  slug varchar(90) NOT NULL,
  label varchar(100) NOT NULL,
  CHECK (kind IN ('category','collection')),
  UNIQUE (edition_id,slug),
  UNIQUE (edition_id,id),
  CHECK (length(trim(label))>0)
);

-- Public on release / Approved display copy and effective availability input for one piece per edition.
CREATE TABLE listing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES edition(id),
  piece_id uuid NOT NULL REFERENCES piece(id),
  slug varchar(90) NOT NULL,
  title varchar(160) NOT NULL,
  description text NOT NULL,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  karat smallint,
  weight_mg integer,
  available boolean NOT NULL DEFAULT false,
  UNIQUE (edition_id,piece_id),
  UNIQUE (edition_id,slug),
  UNIQUE (edition_id,id),
  CHECK (karat BETWEEN 1 AND 24),
  CHECK (weight_mg > 0),
  CHECK (jsonb_typeof(specs)='object'),
  CHECK (length(trim(title))>0)
);
CREATE INDEX listing_ix1 ON listing (piece_id);
CREATE INDEX listing_ix2 ON listing (edition_id,available,karat,id);
CREATE INDEX listing_ix3 ON listing USING gin (to_tsvector('simple',title || ' ' || description));

-- Public on release / Join listing to category or collection. Both composite references enforce the same edition.
CREATE TABLE membership (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL,
  listing_id uuid NOT NULL,
  grouping_id uuid NOT NULL,
  FOREIGN KEY (edition_id,listing_id) REFERENCES listing(edition_id,id),
  FOREIGN KEY (edition_id,grouping_id) REFERENCES grouping(edition_id,id),
  UNIQUE (edition_id,listing_id,grouping_id)
);
CREATE INDEX membership_ix1 ON membership (edition_id,grouping_id);

-- Internal / Private source and internal render manifest. Only screened published renditions are served.
CREATE TABLE asset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_key text NOT NULL UNIQUE,
  sha256 char(64) NOT NULL,
  state text NOT NULL,
  renditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  uploaded_by uuid NOT NULL REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state IN ('queued','ready','rejected')),
  CHECK (jsonb_typeof(renditions)='object')
);
CREATE INDEX asset_ix1 ON asset (state,created_at);
CREATE INDEX asset_ix2 ON asset (uploaded_by);
CREATE INDEX asset_ix3 ON asset (sha256);

-- Public on release / Associate an ordered, accessible view with a listing. Reuse master assets across editions.
CREATE TABLE photo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listing(id),
  asset_id uuid NOT NULL REFERENCES asset(id),
  angle smallint NOT NULL,
  alt varchar(240) NOT NULL,
  UNIQUE (listing_id,angle),
  UNIQUE (listing_id,asset_id),
  CHECK (angle BETWEEN 1 AND 3),
  CHECK (length(trim(alt))>0)
);
CREATE INDEX photo_ix1 ON photo (asset_id);

-- Internal / Per-listing pricing alternatives. Null fees mean unknown. Explicit zero means waived.
CREATE TABLE price_rule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL UNIQUE REFERENCES listing(id),
  mode text NOT NULL,
  fixed_minor bigint,
  making_per_g_minor bigint,
  extra_minor bigint,
  currency char(3) NOT NULL DEFAULT 'EGP',
  valid_until timestamptz,
  CHECK (currency='EGP'),
  CHECK (mode IN ('fixed','metal','inquiry')),
  CHECK (fixed_minor > 0 AND making_per_g_minor >= 0 AND extra_minor >= 0),
  CHECK ((mode='fixed' AND fixed_minor IS NOT NULL AND making_per_g_minor IS NULL AND extra_minor IS NULL) OR (mode IN ('metal','inquiry') AND fixed_minor IS NULL)),
  CHECK (mode <> 'inquiry' OR (making_per_g_minor IS NULL AND extra_minor IS NULL))
);

-- Public on release / Structured homepage and contact copy. Sanitize URLs and allow only known keys.
CREATE TABLE content_block (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES edition(id),
  slot varchar(48) NOT NULL,
  value text NOT NULL,
  UNIQUE (edition_id,slot),
  CHECK (slot IN ('headline','intro','store_name','phone','hours','address','estimate_note')),
  CHECK (length(value) BETWEEN 1 AND 2000)
);

-- Licensed / Record each successfully validated provider observation with provenance.
CREATE TABLE quote_batch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider varchar(80) NOT NULL,
  basis varchar(64) NOT NULL,
  fingerprint char(64) NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider,fingerprint)
);
CREATE INDEX quote_batch_ix1 ON quote_batch (fetched_at);

-- Licensed / Direct observed EGP rate in major units per gram. Never overwrite a prior observation.
CREATE TABLE gold_rate (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES quote_batch(id),
  karat smallint NOT NULL,
  egp_per_g numeric(18,6) NOT NULL,
  observed_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  UNIQUE (batch_id,karat),
  CHECK (karat BETWEEN 1 AND 24),
  CHECK (egp_per_g > 0 AND egp_per_g < 1000000000000),
  CHECK (expires_at > observed_at)
);
CREATE INDEX gold_rate_ix1 ON gold_rate (karat,observed_at DESC,id);

-- Restricted / Append-only security and business evidence. Subject is an opaque snapshot reference.
CREATE TABLE audit_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES staff(id),
  action varchar(80) NOT NULL,
  subject varchar(140) NOT NULL,
  request_id uuid NOT NULL,
  outcome varchar(40) NOT NULL,
  digest text,
  at_time timestamptz NOT NULL DEFAULT now(),
  CHECK (length(action)>0)
);
CREATE INDEX audit_event_ix1 ON audit_event (actor_id,at_time);
CREATE INDEX audit_event_ix2 ON audit_event (subject,at_time);
CREATE INDEX audit_event_ix3 ON audit_event (request_id);

-- Internal / Transactional work queue. Use a unique business key and a lease, then retry or dead-letter.
CREATE TABLE work_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind varchar(48) NOT NULL,
  business_key text NOT NULL UNIQUE,
  resource_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'ready',
  attempts integer NOT NULL DEFAULT 0,
  due_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  error_code varchar(64),
  CHECK (state IN ('ready','running','done','dead')),
  CHECK (attempts >= 0)
);
CREATE INDEX work_item_ix1 ON work_item (state,due_at);
CREATE INDEX work_item_ix2 ON work_item (lease_until);
