-- DEV ONLY: stock, insured coverage and a disabled demo code so checkout works locally.
-- Requires dummy-catalog.sql and `npx prisma db seed` (demo-finance / demo-reviewer accounts).
-- Re-runnable: clears only demo commerce rows that no order references.
BEGIN;

-- 1) stock: one unit per demo piece (unique jewellery), two for chains and pairs.
INSERT INTO stock (piece_id, on_hand, held, low_at)
SELECT p.id, CASE WHEN p.sku LIKE 'DEMO-CH-%' OR p.sku LIKE 'DEMO-BG-%' THEN 2 ELSE 1 END, 0, 0
FROM piece p WHERE p.sku LIKE 'DEMO-%'
ON CONFLICT (piece_id) DO NOTHING;

-- 2) coverage: finance drafted, reviewer approved (different people), flat fee per zone.
--    Values are fictional test figures (D104: EGP 20,000 cap, EGP 100 fee), not carrier terms.
DELETE FROM shipping_policy sp WHERE sp.evidence_ref = 'DEMO-COVERAGE'
  AND NOT EXISTS (SELECT 1 FROM checkout_quote q WHERE q.policy_id = sp.id)
  AND NOT EXISTS (SELECT 1 FROM sale s WHERE s.shipping_policy_id = sp.id);
INSERT INTO shipping_policy (zone, method, carrier, fee_minor, cap_minor, starts_at, ends_at, state, created_by, approved_by, evidence_ref)
SELECT z.zone, 'insured', 'demo-carrier', z.fee, 2000000, now() - interval '1 day', now() + interval '365 days', 'active',
       f.id, r.id, 'DEMO-COVERAGE'
FROM (VALUES ('cairo', 10000), ('giza', 10000), ('alexandria', 15000)) AS z(zone, fee)
JOIN staff f ON f.login = 'demo-finance'
JOIN staff r ON r.login = 'demo-reviewer'
WHERE NOT EXISTS (SELECT 1 FROM shipping_policy x WHERE x.zone = z.zone AND x.method = 'insured' AND x.state = 'active');

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM shipping_policy WHERE state = 'active') THEN
    RAISE EXCEPTION 'demo-finance / demo-reviewer staff missing. Run: npx prisma db seed';
  END IF;
END $$;

INSERT INTO promotion (code, kind, value, min_minor, starts_at, ends_at, max_uses, enabled)
VALUES ('DEMO5', 'bps', 500, 0, now(), now() + interval '90 days', 100, false)
ON CONFLICT (code) DO NOTHING;

COMMIT;
