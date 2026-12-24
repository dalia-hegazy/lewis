import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  priceItem,
  type PriceResult,
  type RuleInput,
} from '../pricing/price-engine.js';
import type { Snapshot } from '../feed/rates.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';

export interface LiveListing {
  listingId: string;
  editionId: string;
  pieceId: string;
  sku: string;
  slug: string;
  title: string;
  description: string;
  specs: Record<string, string>;
  karat: number | null;
  weightMg: number | null;
  listed: boolean;
  blocked: boolean;
  free: number;
  rule: RuleInput | null;
}

export interface Filters {
  q?: string;
  group?: string;
  karat?: number;
  available?: boolean;
  skus?: string[];
  slug?: string;
  limit?: number;
}

type Row = {
  listing_id: string;
  edition_id: string;
  piece_id: string;
  sku: string;
  slug: string;
  title: string;
  description: string;
  specs: Record<string, string>;
  karat: number | null;
  weight_mg: number | null;
  available: boolean;
  blocked: boolean;
  on_hand: number | null;
  held: number | null;
  mode: string | null;
  fixed_minor: bigint | null;
  making_per_g_minor: bigint | null;
  extra_minor: bigint | null;
  valid_until: Date | null;
};

@Injectable()
export class CatalogReader {
  constructor(private readonly prisma: PrismaService) {}

  async liveEditionId(tx?: Tx): Promise<string | null> {
    const db = tx ?? this.prisma;
    const e = await db.edition.findFirst({
      where: { state: 'live' },
      select: { id: true },
    });
    return e?.id ?? null;
  }

  async listings(
    editionId: string,
    f: Filters = {},
    tx?: Tx,
  ): Promise<LiveListing[]> {
    const db = tx ?? this.prisma;
    const conds: Prisma.Sql[] = [
      Prisma.sql`l.edition_id = ${editionId}::uuid`,
      Prisma.sql`NOT p.blocked`,
    ];
    if (f.slug) conds.push(Prisma.sql`l.slug = ${f.slug}`);
    if (f.skus) conds.push(Prisma.sql`p.sku = ANY(${f.skus}::text[])`);
    if (f.karat !== undefined) conds.push(Prisma.sql`l.karat = ${f.karat}`);
    if (f.group) {
      conds.push(Prisma.sql`EXISTS (SELECT 1 FROM membership m JOIN grouping g ON g.id = m.grouping_id
        WHERE m.edition_id = l.edition_id AND m.listing_id = l.id AND g.slug = ${f.group})`);
    }
    if (f.q) {
      const q = f.q.trim().replace(/\s+/g, ' ');
      const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      conds.push(Prisma.sql`(p.sku = ${q.toUpperCase()}
        OR to_tsvector('simple', l.title || ' ' || l.description) @@ plainto_tsquery('simple', ${q})
        OR l.title ILIKE ${like})`);
    }
    const rows = await db.$queryRaw<Row[]>`
      SELECT l.id AS listing_id, l.edition_id, l.piece_id, p.sku, l.slug, l.title, l.description, l.specs,
             l.karat, l.weight_mg, l.available, p.blocked, s.on_hand, s.held,
             r.mode, r.fixed_minor, r.making_per_g_minor, r.extra_minor, r.valid_until
      FROM listing l
      JOIN piece p ON p.id = l.piece_id
      LEFT JOIN stock s ON s.piece_id = p.id
      LEFT JOIN price_rule r ON r.listing_id = l.id
      WHERE ${Prisma.join(conds, ' AND ')}
      ORDER BY p.sku
      LIMIT ${f.limit ?? 2000}`;
    const out = rows.map(toListing);
    return f.available === undefined
      ? out
      : out.filter((l) => (l.listed && l.free > 0) === f.available);
  }

  price(l: LiveListing, snap: Snapshot): PriceResult {
    return priceItem(
      { karat: l.karat, weightMg: l.weightMg, rule: l.rule },
      snap.rates,
      snap.at,
    );
  }

  eligible(l: LiveListing, p: PriceResult, qty = 1): boolean {
    return (
      l.listed && !l.blocked && p.totalMinor !== undefined && l.free >= qty
    );
  }
}

function toListing(r: Row): LiveListing {
  return {
    listingId: r.listing_id,
    editionId: r.edition_id,
    pieceId: r.piece_id,
    sku: r.sku,
    slug: r.slug,
    title: r.title,
    description: r.description,
    specs: r.specs ?? {},
    karat: r.karat,
    weightMg: r.weight_mg,
    listed: r.available,
    blocked: r.blocked,
    free: Math.max(0, (r.on_hand ?? 0) - (r.held ?? 0)),
    rule: r.mode
      ? {
          mode: r.mode as RuleInput['mode'],
          fixedMinor: r.fixed_minor,
          makingPerGMinor: r.making_per_g_minor,
          extraMinor: r.extra_minor,
          validUntil: r.valid_until,
        }
      : null,
  };
}
