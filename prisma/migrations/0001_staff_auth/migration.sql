-- Staff authentication tables, from the design's 01-storefront.sql.
-- Difference from the design: totp_cipher is nullable until the OTP decision.

CREATE TABLE "staff" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "login" varchar(80) NOT NULL UNIQUE,
  "password_hash" text NOT NULL,
  "totp_cipher" bytea,
  "last_step" bigint,
  "role" text NOT NULL,
  "enabled" boolean NOT NULL DEFAULT false,
  "auth_epoch" integer NOT NULL DEFAULT 1,
  CHECK ("login" = lower("login") AND length("login") > 0),
  CONSTRAINT "staff_role_ck" CHECK ("role" IN ('editor','publisher')),
  CHECK ("auth_epoch" > 0)
);

CREATE TABLE "staff_session" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "staff_id" uuid NOT NULL REFERENCES "staff"("id"),
  "token_hash" bytea NOT NULL UNIQUE,
  "epoch" integer NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "last_seen" timestamptz NOT NULL DEFAULT now(),
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  CHECK ("expires_at" > "created_at")
);
