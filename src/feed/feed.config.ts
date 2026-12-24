export const FEED_CONFIG = Symbol('FEED_CONFIG');

export interface FeedConfig {
  provider: string;
  intervalMs: number;
  maxAgeMs: number;
  boardKarats: number[];
  calculatorKarats: number[];
  quarantineBps: number;
  showStale: boolean;
  fetchTimeoutMs: number;
  mock: {
    rates: Record<string, string>;
    driftBps: number;
    coinMinor: bigint | null;
  };
  http: { url: string; apiKey: string };
}

function karats(raw: string | undefined, def: number[]): number[] {
  if (!raw) return def;
  const list = raw.split(',').map((s) => Number(s.trim()));
  if (list.some((k) => !Number.isInteger(k) || k < 1 || k > 24))
    throw new Error('Karat lists must be integers 1–24');
  return [...new Set(list)].sort((a, b) => b - a);
}

export function loadFeedConfig(
  env: NodeJS.ProcessEnv = process.env,
): FeedConfig {
  const production = env.NODE_ENV === 'production';
  const provider = (env.GOLD_FEED_PROVIDER ?? 'mock').trim();
  if (production && provider === 'mock')
    throw new Error('GOLD_FEED_PROVIDER=mock is development-only.');
  const boardKarats = karats(env.GOLD_BOARD_KARATS, [24, 21, 18, 14]);
  const calculatorKarats = karats(env.GOLD_CALC_KARATS, [24, 21, 18]);
  for (const k of calculatorKarats) {
    if (!boardKarats.includes(k))
      throw new Error(
        `GOLD_CALC_KARATS ${k} must also be on GOLD_BOARD_KARATS`,
      );
  }
  let rates: Record<string, string> = {
    '24': '4570.00',
    '21': '4000.00',
    '18': '3430.00',
    '14': '2665.00',
  };
  if (env.GOLD_MOCK_RATES)
    rates = JSON.parse(env.GOLD_MOCK_RATES) as Record<string, string>;
  return {
    provider,
    intervalMs: Number(env.GOLD_FEED_INTERVAL_SECONDS ?? 300) * 1000,
    maxAgeMs: Number(env.GOLD_RATE_MAX_AGE_MINUTES ?? 15) * 60_000,
    boardKarats,
    calculatorKarats,
    quarantineBps: Number(env.GOLD_QUARANTINE_BPS ?? 1000),
    showStale:
      (env.GOLD_SHOW_STALE ?? (production ? 'false' : 'true')) === 'true',
    fetchTimeoutMs: Number(env.GOLD_FETCH_TIMEOUT_MS ?? 8000),
    mock: {
      rates,
      driftBps: Number(env.GOLD_MOCK_DRIFT_BPS ?? 0),
      coinMinor: env.GOLD_MOCK_COIN_MINOR
        ? BigInt(env.GOLD_MOCK_COIN_MINOR)
        : 3_350_000n,
    },
    http: { url: env.GOLD_FEED_URL ?? '', apiKey: env.GOLD_FEED_API_KEY ?? '' },
  };
}
