-- Registration proves both contacts: the email code stays in proof_hash, the SMS code goes here.
ALTER TABLE challenge ADD COLUMN sms_proof_hash bytea;

-- Open registrations made before this change can no longer be completed.
UPDATE challenge SET used_at = now() WHERE purpose = 'register' AND used_at IS NULL;

ALTER TABLE challenge ADD CONSTRAINT challenge_register_dual_proof
  CHECK (purpose <> 'register' OR sms_proof_hash IS NOT NULL) NOT VALID;
