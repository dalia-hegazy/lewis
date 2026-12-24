import { Inject, Injectable } from '@nestjs/common';
import { decodeCursor, encodeCursor } from '../common/cursor.js';
import { Problems } from '../common/problem.js';
import { FEED_CONFIG, type FeedConfig } from '../feed/feed.config.js';
import { RatesService, type Snapshot } from '../feed/rates.service.js';
import { CipherService } from '../platform/cipher.service.js';
import { sha256hex } from '../platform/platform.config.js';
import { canonicalJson } from '../platform/canonical-json.js';
import {
  isFresh,
  metalOnlyMg,
  type PriceResult,
} from '../pricing/price-engine.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CatalogReader, type LiveListing } from './catalog.reader.js';
import type { EstimateDto, ProductsQuery } from './catalog.dto.js';

const mediaBase = () =>
  (process.env.PUBLIC_MEDIA_BASE_URL ?? '').replace(/\/$/, '');

export function priceView(p: PriceResult) {
  return {
    mode: p.mode,
    currency: p.currency,
    ...(p.totalMinor !== undefined ? { totalMinor: Number(p.totalMinor) } : {}),
    ...(p.metalMinor !== undefined ? { metalMinor: Number(p.metalMinor) } : {}),
    ...(p.makingMinor !== undefined
      ? { makingMinor: Number(p.makingMinor) }
      : {}),
    ...(p.extraMinor !== undefined ? { extraMinor: Number(p.extraMinor) } : {}),
    ...(p.rateId ? { rateId: p.rateId } : {}),
    ...(p.asOf ? { asOf: p.asOf.toISOString() } : {}),
    ...(p.reason ? { reason: p.reason } : {}),
  };
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: CatalogReader,
    private readonly rates: RatesService,
    private readonly cipher: CipherService,
    @Inject(FEED_CONFIG) private readonly feed: FeedConfig,
  ) {}

  private async live(): Promise<string> {
    const id = await this.reader.liveEditionId();
    if (!id)
      throw Problems.unavailable(
        'catalog_unavailable',
        'The catalogue is not published yet',
      );
    return id;
  }

  async site() {
    const editionId = await this.live();
    const blocks = await this.prisma.contentBlock.findMany({
      where: { editionId },
      orderBy: { slot: 'asc' },
    });
    return {
      editionId,
      blocks: blocks.map((b) => ({ slot: b.slot, value: b.value })),
    };
  }

  async groups(kind?: string) {
    const editionId = await this.live();
    const rows = await this.prisma.grouping.findMany({
      where: { editionId, ...(kind ? { kind } : {}) },
      orderBy: [{ kind: 'asc' }, { label: 'asc' }],
    });
    return {
      items: rows.map((g) => ({
        id: g.id,
        slug: g.slug,
        kind: g.kind,
        label: g.label,
      })),
    };
  }

  async products(q: ProductsQuery) {
    const editionId = await this.live();
    const snap = await this.rates.snapshot();
    const limit = q.limit ?? 24;
    const sort = q.sort ?? 'name';
    const queryHash = sha256hex(
      canonicalJson({ ...q, cursor: undefined, limit: undefined }),
    ).slice(0, 16);
    const rateKey = this.rateKey(snap);
    let offset = 0;
    if (q.cursor) {
      const c = decodeCursor<{ e: string; h: string; r: string; o: number }>(
        this.cipher,
        'products',
        q.cursor,
      );
      if (c.h !== queryHash)
        throw Problems.malformed(
          'cursor_mismatch',
          'Cursor does not match the query',
        );
      if (c.e !== editionId || (sort === 'price' && c.r !== rateKey)) {
        throw Problems.conflict(
          'snapshot_changed',
          'The catalogue or prices changed. Start again.',
        );
      }
      offset = c.o;
    }
    const all = await this.reader.listings(editionId, {
      q: q.q,
      group: q.group,
      karat: q.karat,
      available: q.available,
    });
    const priced = all.map((l) => ({ l, p: this.reader.price(l, snap) }));
    priced.sort((a, b) => {
      if (sort === 'weight') {
        const d = (b.l.weightMg ?? -1) - (a.l.weightMg ?? -1);
        if (d) return d;
      } else if (sort === 'price') {
        const at = a.p.totalMinor,
          bt = b.p.totalMinor; // unknown totals last
        if (at === undefined && bt !== undefined) return 1;
        if (bt === undefined && at !== undefined) return -1;
        if (at !== undefined && bt !== undefined && at !== bt)
          return at < bt ? -1 : 1;
      } else {
        const d = a.l.title.localeCompare(b.l.title);
        if (d) return d;
      }
      return a.l.sku < b.l.sku ? -1 : a.l.sku > b.l.sku ? 1 : 0; // deterministic SKU tie-break
    });
    const page = priced.slice(offset, offset + limit);
    const images = await this.firstImages(page.map((x) => x.l.listingId));
    const next =
      offset + limit < priced.length
        ? encodeCursor(this.cipher, 'products', {
            e: editionId,
            h: queryHash,
            r: rateKey,
            o: offset + limit,
          })
        : undefined;
    return {
      editionId,
      items: page.map(({ l, p }) => this.card(l, p, images.get(l.listingId))),
      ...(next ? { next } : {}),
    };
  }

  async product(slug: string) {
    const editionId = await this.live();
    const [l] = await this.reader.listings(editionId, { slug });
    if (!l) throw Problems.notFound();
    const snap = await this.rates.snapshot();
    const p = this.reader.price(l, snap);
    const [groups, photos, fit] = await Promise.all([
      this.prisma.grouping.findMany({
        where: { editionId, memberships: { some: { listingId: l.listingId } } },
        orderBy: [{ kind: 'asc' }, { label: 'asc' }],
      }),
      this.prisma.photo.findMany({
        where: { listingId: l.listingId },
        include: { asset: true },
        orderBy: { angle: 'asc' },
      }),
      this.prisma.fitOption.findFirst({
        where: { editionId, listingId: l.listingId },
      }),
    ]);
    let options:
      { sku: string; size: string; available: boolean }[] | undefined;
    if (fit) {
      const fam = await this.prisma.fitOption.findMany({
        where: { editionId, family: fit.family, system: fit.system },
        include: {
          listing: { include: { piece: { include: { stock: true } } } },
        },
        orderBy: { sizeCode: 'asc' },
      });
      options = fam
        .filter((f) => !f.listing.piece.blocked)
        .map((f) => {
          const s = f.listing.piece.stock;
          return {
            sku: f.listing.piece.sku,
            size: f.sizeCode,
            available: f.listing.available && !!s && s.onHand - s.held > 0,
          };
        });
    }
    const images = photos
      .filter((ph) => ph.asset.state === 'ready')
      .map((ph) => this.image(ph.asset.renditions, ph.alt, ph.angle, 'large'));
    return {
      editionId,
      card: this.card(l, p, images[0]),
      description: l.description,
      specs: l.specs,
      groups: groups.map((g) => ({
        id: g.id,
        slug: g.slug,
        kind: g.kind,
        label: g.label,
      })),
      images: images.filter(Boolean),
      ...(options ? { options } : {}),
    };
  }

  async estimate(dto: EstimateDto) {
    if (!this.feed.calculatorKarats.includes(dto.karat)) {
      throw Problems.rule(
        'karat_unsupported',
        'This karat is not offered by the calculator',
        { karat: 'unsupported' },
      );
    }
    const editionId = await this.live();
    const snap = await this.rates.snapshot();
    const rate = snap.rates.get(dto.karat);
    if (!rate)
      throw Problems.unavailable(
        'RATE_UNAVAILABLE',
        'A current gold rate is unavailable',
      );
    if (!isFresh(rate, snap.at))
      throw Problems.unavailable(
        'RATE_STALE',
        'A current gold rate is unavailable',
      );

    const budget = BigInt(dto.budgetMinor);
    const limit = dto.limit ?? 24;
    const hash = sha256hex(
      canonicalJson({
        b: dto.budgetMinor,
        k: dto.karat,
        c: dto.category ?? null,
      }),
    ).slice(0, 16);
    let offset = 0;
    if (dto.cursor) {
      const c = decodeCursor<{ e: string; r: string; h: string; o: number }>(
        this.cipher,
        'estimate',
        dto.cursor,
      );
      if (c.h !== hash)
        throw Problems.malformed(
          'cursor_mismatch',
          'Cursor does not match the query',
        );
      if (c.e !== editionId || c.r !== rate.rateId) {
        throw Problems.conflict(
          'snapshot_changed',
          'The gold price or catalogue changed. Recalculate.',
        );
      }
      offset = c.o;
    }

    const pinned: Snapshot = {
      at: snap.at,
      rates: new Map([[dto.karat, rate]]),
    };
    const listings = await this.reader.listings(editionId, {
      karat: dto.karat,
    });
    const categories = await this.primaryCategories(
      editionId,
      listings.map((l) => l.listingId),
    );
    let incomplete = 0;
    const matched: {
      l: LiveListing;
      p: PriceResult;
      cat: string | undefined;
    }[] = [];
    for (const l of listings) {
      if (!l.listed || l.free <= 0) continue;
      const p = this.reader.price(l, pinned);
      if (p.totalMinor === undefined) {
        if (p.reason !== 'inquiry') incomplete++;
        continue;
      }
      if (p.totalMinor > budget) continue;
      matched.push({ l, p, cat: categories.get(l.listingId) });
    }
    const buckets = new Map<string, { count: number; min: bigint }>();
    for (const m of matched) {
      if (!m.cat) continue;
      const b = buckets.get(m.cat) ?? { count: 0, min: m.p.totalMinor! };
      b.count++;
      if (m.p.totalMinor! < b.min) b.min = m.p.totalMinor!;
      buckets.set(m.cat, b);
    }
    const filtered = dto.category
      ? matched.filter((m) => m.cat === dto.category)
      : matched;
    filtered.sort((a, b) =>
      a.p.totalMinor! === b.p.totalMinor!
        ? a.l.sku < b.l.sku
          ? -1
          : 1
        : a.p.totalMinor! > b.p.totalMinor!
          ? -1
          : 1,
    );
    const page = filtered.slice(offset, offset + limit);
    const images = await this.firstImages(page.map((x) => x.l.listingId));
    const next =
      offset + limit < filtered.length
        ? encodeCursor(this.cipher, 'estimate', {
            e: editionId,
            r: rate.rateId,
            h: hash,
            o: offset + limit,
          })
        : undefined;
    return {
      editionId,
      rate: this.rates.view(snap, dto.karat),
      currency: 'EGP',
      metalOnlyMg: Number(metalOnlyMg(budget, rate.egpPerGram)),
      groups: [...buckets.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([category, b]) => ({
          category,
          count: b.count,
          minimumMinor: Number(b.min),
        })),
      items: page.map(({ l, p }) => this.card(l, p, images.get(l.listingId))),
      incompleteCount: incomplete,
      ...(next ? { next } : {}),
    };
  }

  private rateKey(s: Snapshot) {
    return [...s.rates.values()]
      .map((r) => r.rateId)
      .sort()
      .join(',');
  }

  card(
    l: LiveListing,
    p: PriceResult,
    image?: { src: string; alt: string; angle: number },
  ) {
    return {
      sku: l.sku,
      slug: l.slug,
      title: l.title,
      available: l.listed && l.free > 0,
      ...(l.karat !== null ? { karat: l.karat } : {}),
      ...(l.weightMg !== null ? { weightMg: l.weightMg } : {}),
      price: priceView(p),
      ...(image ? { image } : {}),
    };
  }

  private image(
    renditions: unknown,
    alt: string,
    angle: number,
    size: 'thumb' | 'large',
  ) {
    const r = (renditions ?? {}) as Record<string, string>;
    const path = r[size] ?? r.large ?? r.thumb;
    return { src: `${mediaBase()}${path ?? ''}`, alt, angle };
  }

  private async firstImages(listingIds: string[]) {
    const out = new Map<string, { src: string; alt: string; angle: number }>();
    if (!listingIds.length) return out;
    const photos = await this.prisma.photo.findMany({
      where: {
        listingId: { in: listingIds },
        angle: 1,
        asset: { state: 'ready' },
      },
      include: { asset: true },
    });
    for (const ph of photos)
      out.set(
        ph.listingId,
        this.image(ph.asset.renditions, ph.alt, ph.angle, 'thumb'),
      );
    return out;
  }

  private async primaryCategories(editionId: string, listingIds: string[]) {
    const out = new Map<string, string>();
    if (!listingIds.length) return out;
    const rows = await this.prisma.membership.findMany({
      where: {
        editionId,
        listingId: { in: listingIds },
        grouping: { kind: 'category' },
      },
      include: { grouping: true },
      orderBy: { grouping: { slug: 'asc' } },
    });
    for (const m of rows)
      if (!out.has(m.listingId)) out.set(m.listingId, m.grouping.slug);
    return out;
  }
}
