-- DEV ONLY: temporary dummy catalog, built from the approved Lewis-Home-Mix-v14 homepage.
-- Re-runnable: it first removes only its own demo rows (SKU prefix DEMO-, edition approval_ref
-- 'DEMO-SEED', asset keys 'demo/', rate provider 'demo'), then recreates them.
-- Requires the admin staff row (run `npx prisma db seed` first).
-- NOT for production. When the real data arrives, delete the demo rows (or reseed) before importing.
BEGIN;

-- 1) remove previous demo rows (children first)
DELETE FROM photo WHERE listing_id IN (SELECT l.id FROM listing l JOIN edition e ON e.id=l.edition_id WHERE e.approval_ref='DEMO-SEED');
DELETE FROM price_rule WHERE listing_id IN (SELECT l.id FROM listing l JOIN edition e ON e.id=l.edition_id WHERE e.approval_ref='DEMO-SEED');
DELETE FROM membership WHERE edition_id IN (SELECT id FROM edition WHERE approval_ref='DEMO-SEED');
DELETE FROM listing WHERE edition_id IN (SELECT id FROM edition WHERE approval_ref='DEMO-SEED');
DELETE FROM grouping WHERE edition_id IN (SELECT id FROM edition WHERE approval_ref='DEMO-SEED');
DELETE FROM content_block WHERE edition_id IN (SELECT id FROM edition WHERE approval_ref='DEMO-SEED');
DELETE FROM edition WHERE approval_ref='DEMO-SEED';
DELETE FROM asset WHERE source_key LIKE 'demo/%';
-- Keep demo pieces that something else already points at (stock, carts, favourites): they are reused below.
DELETE FROM piece p WHERE p.sku LIKE 'DEMO-%'
  AND NOT EXISTS (SELECT 1 FROM stock x WHERE x.piece_id = p.id)
  AND NOT EXISTS (SELECT 1 FROM cart_line x WHERE x.piece_id = p.id)
  AND NOT EXISTS (SELECT 1 FROM wish x WHERE x.piece_id = p.id)
  AND NOT EXISTS (SELECT 1 FROM listing x WHERE x.piece_id = p.id);
DELETE FROM gold_rate WHERE batch_id IN (SELECT id FROM quote_batch WHERE provider='demo');
DELETE FROM quote_batch WHERE provider='demo';

-- 2) live edition owned by the admin
INSERT INTO edition (id, state, revision, created_by, manifest_hash, approval_ref, published_by, published_at)
SELECT gen_random_uuid(), 'live', 1, s.id, encode(sha256('demo-manifest'::bytea),'hex'), 'DEMO-SEED', s.id, now()
FROM staff s WHERE s.login='admin';

-- fail loudly if the admin row was missing
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM edition WHERE approval_ref='DEMO-SEED') THEN RAISE EXCEPTION 'Admin staff row not found. Run: npx prisma db seed'; END IF; END $$;

-- 3) categories and collections
INSERT INTO grouping (edition_id, kind, slug, label)
SELECT e.id, v.kind, v.slug, v.label FROM edition e,
(VALUES
  ('category','rings','Rings'),
  ('category','necklaces','Necklaces'),
  ('category','earrings','Earrings'),
  ('category','bracelets','Bracelets'),
  ('category','chains','Chains'),
  ('category','sets','Sets'),
  ('category','pendants','Pendants'),
  ('category','anklets','Anklets'),
  ('category','bangles','Bangles'),
  ('category','charms','Charms'),
  ('category','diamonds','Diamonds'),
  ('category','piercings','Piercings'),
  ('collection','filigree-set','The Filigree Set'),
  ('collection','everyday-layers','Everyday Layers'),
  ('collection','diamond-evening','Diamond Evening')
) AS v(kind,slug,label)
WHERE e.approval_ref='DEMO-SEED';

-- 4) permanent pieces (SKUs)
INSERT INTO piece (sku) VALUES
  ('DEMO-R-101'),
  ('DEMO-CH-101'),
  ('DEMO-E-101'),
  ('DEMO-BG-101'),
  ('DEMO-N-101'),
  ('DEMO-BR-101'),
  ('DEMO-R-102'),
  ('DEMO-E-102'),
  ('DEMO-N-102'),
  ('DEMO-BG-102'),
  ('DEMO-S-101'),
  ('DEMO-AN-101'),
  ('DEMO-BR-102'),
  ('DEMO-P-101'),
  ('DEMO-BG-103'),
  ('DEMO-CH-102'),
  ('DEMO-E-103'),
  ('DEMO-N-103'),
  ('DEMO-R-103'),
  ('DEMO-BG-104'),
  ('DEMO-R-201'),
  ('DEMO-N-201'),
  ('DEMO-E-201'),
  ('DEMO-PC-101'),
  ('DEMO-BR-103'),
  ('DEMO-N-301')
ON CONFLICT (sku) DO NOTHING;

-- 5) listings (karat and weight_mg are NULL on the 'incomplete' demo piece)
INSERT INTO listing (edition_id, piece_id, slug, title, description, specs, karat, weight_mg, available)
SELECT e.id, pc.id, v.slug, v.title, v.description, v.specs, v.karat, v.weight_mg, v.available
FROM edition e,
(VALUES
  ('DEMO-R-101','classic-ring','Classic ring','Demo description for Classic ring. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,4500,true),
  ('DEMO-CH-101','twisted-chain','Twisted chain','Demo description for Twisted chain. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,4900,true),
  ('DEMO-E-101','hoop-earrings','Hoop earrings','Demo description for Hoop earrings. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,3200,true),
  ('DEMO-BG-101','plain-bangle','Plain bangle','Demo description for Plain bangle. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,9000,true),
  ('DEMO-N-101','pendant-necklace','Pendant necklace','Demo description for Pendant necklace. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,2600,true),
  ('DEMO-BR-101','link-bracelet','Link bracelet','Demo description for Link bracelet. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,6200,true),
  ('DEMO-R-102','signet-ring','Signet ring','Demo description for Signet ring. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,5200,true),
  ('DEMO-E-102','large-hoops','Large hoops','Demo description for Large hoops. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,4100,true),
  ('DEMO-N-102','layered-necklace','Layered necklace','Demo description for Layered necklace. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,7800,true),
  ('DEMO-BG-102','bangle-pair','Bangle pair','Demo description for Bangle pair. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,12000,true),
  ('DEMO-S-101','coin-set','Coin set','Demo description for Coin set. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,8400,true),
  ('DEMO-AN-101','charm-anklet','Charm anklet','Demo description for Charm anklet. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,3600,true),
  ('DEMO-BR-102','charm-bracelet','Charm bracelet','Demo description for Charm bracelet. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,4800,true),
  ('DEMO-P-101','pendant-trio','Pendant trio','Demo description for Pendant trio. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,5100,true),
  ('DEMO-BG-103','bangle-stack','Bangle stack','Demo description for Bangle stack. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,15000,true),
  ('DEMO-CH-102','rope-chain','Rope chain','Demo description for Rope chain. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,10200,true),
  ('DEMO-E-103','filigree-drop-earrings','Filigree drop earrings','Demo description for Filigree drop earrings. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,6800,true),
  ('DEMO-N-103','double-filigree-necklace','Double filigree necklace','Demo description for Double filigree necklace. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,14500,true),
  ('DEMO-R-103','filigree-ring','Filigree ring','Demo description for Filigree ring. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,3900,true),
  ('DEMO-BG-104','engraved-bangle-pair','Engraved bangle pair','Demo description for Engraved bangle pair. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,18000,true),
  ('DEMO-R-201','diamond-solitaire-ring','Diamond solitaire ring','Demo description for Diamond solitaire ring. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,3400,true),
  ('DEMO-N-201','diamond-pendant-necklace','Diamond pendant necklace','Demo description for Diamond pendant necklace. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,4200,true),
  ('DEMO-E-201','diamond-stud-earrings','Diamond stud earrings','Demo description for Diamond stud earrings. Replace with the real product text.','{"karat": "18K", "source": "demo"}'::jsonb,18,2100,true),
  ('DEMO-PC-101','gold-nose-stud','Gold nose stud','Demo description for Gold nose stud. Replace with the real product text.','{"karat": "14K", "source": "demo"}'::jsonb,14,900,true),
  ('DEMO-BR-103','sold-out-cuff-bracelet','Sold-out cuff bracelet','Demo description for Sold-out cuff bracelet. Replace with the real product text.','{"karat": "21K", "source": "demo"}'::jsonb,21,11000,false),
  ('DEMO-N-301','custom-name-necklace','Custom name necklace','Demo description for Custom name necklace. Replace with the real product text.','{"source": "demo"}'::jsonb,NULL,NULL,true)
) AS v(sku,slug,title,description,specs,karat,weight_mg,available)
JOIN piece pc ON pc.sku=v.sku
WHERE e.approval_ref='DEMO-SEED';

-- 6) memberships (category and optional collection)
INSERT INTO membership (edition_id, listing_id, grouping_id)
SELECT e.id, l.id, g.id
FROM edition e,
(VALUES
  ('classic-ring','rings'),
  ('twisted-chain','chains'),
  ('hoop-earrings','earrings'),
  ('plain-bangle','bangles'),
  ('pendant-necklace','necklaces'),
  ('pendant-necklace','pendants'),
  ('link-bracelet','bracelets'),
  ('signet-ring','rings'),
  ('large-hoops','earrings'),
  ('layered-necklace','necklaces'),
  ('layered-necklace','everyday-layers'),
  ('bangle-pair','bangles'),
  ('bangle-pair','everyday-layers'),
  ('coin-set','sets'),
  ('charm-anklet','anklets'),
  ('charm-anklet','charms'),
  ('charm-bracelet','bracelets'),
  ('charm-bracelet','charms'),
  ('pendant-trio','pendants'),
  ('bangle-stack','bangles'),
  ('bangle-stack','everyday-layers'),
  ('rope-chain','chains'),
  ('rope-chain','everyday-layers'),
  ('filigree-drop-earrings','earrings'),
  ('filigree-drop-earrings','filigree-set'),
  ('double-filigree-necklace','necklaces'),
  ('double-filigree-necklace','filigree-set'),
  ('filigree-ring','rings'),
  ('filigree-ring','filigree-set'),
  ('engraved-bangle-pair','bangles'),
  ('engraved-bangle-pair','filigree-set'),
  ('diamond-solitaire-ring','rings'),
  ('diamond-solitaire-ring','diamonds'),
  ('diamond-solitaire-ring','diamond-evening'),
  ('diamond-pendant-necklace','necklaces'),
  ('diamond-pendant-necklace','diamonds'),
  ('diamond-pendant-necklace','diamond-evening'),
  ('diamond-stud-earrings','earrings'),
  ('diamond-stud-earrings','diamonds'),
  ('diamond-stud-earrings','diamond-evening'),
  ('gold-nose-stud','piercings'),
  ('sold-out-cuff-bracelet','bracelets'),
  ('custom-name-necklace','necklaces')
) AS v(listing_slug,group_slug)
JOIN listing l ON l.edition_id=(SELECT id FROM edition WHERE approval_ref='DEMO-SEED') AND l.slug=v.listing_slug
JOIN grouping g ON g.edition_id=l.edition_id AND g.slug=v.group_slug
WHERE e.approval_ref='DEMO-SEED';

-- 7) price rules. Amounts are in minor units (piastres). metal = weight x live rate + making per gram.
INSERT INTO price_rule (listing_id, mode, fixed_minor, making_per_g_minor, extra_minor)
SELECT l.id, v.mode, v.fixed_minor, v.making_per_g_minor, v.extra_minor
FROM (VALUES
  ('classic-ring','metal',NULL,12889,0),
  ('twisted-chain','metal',NULL,12816,0),
  ('hoop-earrings','metal',NULL,16250,0),
  ('plain-bangle','metal',NULL,10444,0),
  ('pendant-necklace','metal',NULL,18462,0),
  ('link-bracelet','metal',NULL,12258,0),
  ('signet-ring','metal',NULL,12308,0),
  ('large-hoops','metal',NULL,14390,0),
  ('layered-necklace','metal',NULL,11282,0),
  ('bangle-pair','metal',NULL,9167,0),
  ('coin-set','metal',NULL,67952,0),
  ('charm-anklet','metal',NULL,42833,0),
  ('charm-bracelet','metal',NULL,44708,0),
  ('pendant-trio','metal',NULL,46216,0),
  ('bangle-stack','metal',NULL,16000,0),
  ('rope-chain','metal',NULL,14706,0),
  ('filigree-drop-earrings','metal',NULL,0,0),
  ('double-filigree-necklace','metal',NULL,0,0),
  ('filigree-ring','metal',NULL,0,0),
  ('engraved-bangle-pair','metal',NULL,0,0),
  ('diamond-solitaire-ring','inquiry',NULL,NULL,NULL),
  ('diamond-pendant-necklace','inquiry',NULL,NULL,NULL),
  ('diamond-stud-earrings','fixed',3500000,NULL,NULL),
  ('gold-nose-stud','metal',NULL,77944,0),
  ('sold-out-cuff-bracelet','metal',NULL,17273,0)
) AS v(listing_slug,mode,fixed_minor,making_per_g_minor,extra_minor)
JOIN listing l ON l.edition_id=(SELECT id FROM edition WHERE approval_ref='DEMO-SEED') AND l.slug=v.listing_slug;

-- 8) placeholder photos: 3 angles per piece. Real images arrive later through the media pipeline.
-- The renditions JSON shape here is a placeholder, to be fixed when the media upload is built.
INSERT INTO asset (source_key, sha256, state, renditions, uploaded_by)
SELECT 'demo/' || pc.sku || '/' || a.n || '.jpg',
       encode(sha256(convert_to('demo/' || pc.sku || '/' || a.n,'UTF8')),'hex'),
       'ready',
       jsonb_build_object('thumb','/demo/' || pc.sku || '/' || a.n || '-400.webp','large','/demo/' || pc.sku || '/' || a.n || '-1200.webp'),
       s.id
FROM piece pc CROSS JOIN generate_series(1,3) AS a(n) CROSS JOIN staff s
WHERE pc.sku LIKE 'DEMO-%' AND s.login='admin';

INSERT INTO photo (listing_id, asset_id, angle, alt)
SELECT l.id, a.id, n.angle,
       l.title || CASE n.angle WHEN 1 THEN ' - front view' WHEN 2 THEN ' - side view' ELSE ' - detail view' END
FROM listing l
JOIN edition e ON e.id=l.edition_id AND e.approval_ref='DEMO-SEED'
JOIN piece pc ON pc.id=l.piece_id
CROSS JOIN generate_series(1,3) AS n(angle)
JOIN asset a ON a.source_key='demo/' || pc.sku || '/' || n.angle || '.jpg';

-- 9) homepage and contact copy (the phone numbers and address come from the approved design)
INSERT INTO content_block (edition_id, slot, value)
SELECT e.id, v.slot, v.value FROM edition e,
(VALUES
  ('headline','Your Style, Our Touch.'),
  ('intro','Gold and diamonds, weighed and priced in the open.'),
  ('store_name','Lewis Jewelry'),
  ('phone','01117999070 / 01115577707'),
  ('hours','Daily 10:00 - 22:00 (placeholder, to be confirmed)'),
  ('address','E109, New Cairo 1, Cairo Governorate 11865, Rock Gold Mall'),
  ('estimate_note','Estimates reflect available pricing information and change with the gold rate.')
) AS v(slot,value)
WHERE e.approval_ref='DEMO-SEED';

-- 10) sample gold rates (EGP per gram). expires_at is far ahead only so dev is never blocked by the stale check.
WITH b AS (
  INSERT INTO quote_batch (provider, basis, fingerprint)
  VALUES ('demo','demo sample prices', encode(sha256(convert_to('demo-' || clock_timestamp()::text,'UTF8')),'hex'))
  RETURNING id
)
INSERT INTO gold_rate (batch_id, karat, egp_per_g, observed_at, expires_at)
SELECT b.id, v.karat, v.rate, now(), now() + interval '30 days'
FROM b, (VALUES (24,4570),(21,4000),(18,3430),(14,2665)) AS v(karat,rate);

COMMIT;
