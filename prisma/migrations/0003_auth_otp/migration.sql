-- Auth additions: SMS OTP for staff sign-in and failed-login throttling.
-- The design only had TOTP for staff (staff.totp_cipher / last_step). Those columns stay,
-- unused for now, in case the team switches back to an authenticator app.

-- E.164 phone number the sign-in code is sent to.
ALTER TABLE staff
  ADD COLUMN phone varchar(20) CHECK (phone ~ '^\+[1-9][0-9]{7,14}$');

-- One row per code sent. Only a keyed hash of the code is stored, never the code.
CREATE TABLE otp_challenge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff(id),
  code_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (attempts >= 0)
);
CREATE INDEX otp_challenge_ix1 ON otp_challenge (staff_id, created_at DESC);

-- One row per failed sign-in step. `bucket` is a SHA-256 hex of "login|ip" or of the ip alone.
CREATE TABLE auth_failure (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket char(64) NOT NULL,
  at_time timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_failure_ix1 ON auth_failure (bucket, at_time);
