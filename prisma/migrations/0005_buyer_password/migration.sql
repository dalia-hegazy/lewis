ALTER TABLE buyer
  ADD COLUMN password_hash text,
  ADD COLUMN password_changed_at timestamptz,
  ADD COLUMN phone_hash bytea,
  ADD COLUMN phone_cipher bytea,
  ADD CONSTRAINT buyer_phone_pair CHECK ((phone_hash IS NULL) = (phone_cipher IS NULL));
CREATE UNIQUE INDEX buyer_phone_uq ON buyer (phone_hash);

ALTER TABLE challenge ADD COLUMN payload_cipher bytea;
ALTER TABLE challenge DROP CONSTRAINT challenge_purpose_check;
ALTER TABLE challenge ADD CONSTRAINT challenge_purpose_check
  CHECK (purpose IN ('signin','checkout','order_recovery','register','password_reset'));
