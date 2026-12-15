import type {
  CopyabilityVerdict,
  ReputationConfidenceTier,
  ReputationLeaderboardResponse,
  ReputationSnapshot,
  WalletAuditResponse,
  WhaleArchetype,
  WhaleReputation,
} from './types';

const REPUTATION_TABLE = 'krill_whale_reputations';
const SNAPSHOTS_TABLE = 'krill_audit_snapshots';

// Minimum gap before recording a new snapshot for interactive user audits
// (prevents slider drags from creating noisy duplicate snapshots)
const USER_AUDIT_DEDUP_MS = 15 * 60 * 1000; // 15 minutes
const DAILY_CRON_DEDUP_MS = 12 * 60 * 60 * 1000; // 12 hours

interface DbReputationRow {
  wallet_address: string;
  reputation_score: number | string;
  confidence_tier: ReputationConfidenceTier;
  latest_copyability_score: number;
  latest_verdict: CopyabilityVerdict;
  latest_archetype: WhaleArchetype | null;
  latest_alpha_decay_pct: number | string;
  latest_median_hold_min: number | string;
  latest_thin_pool_pct: number | string;
  latest_avg_liquidity_usd: number | string;
  latest_whale_pnl_usd: number | string;
  latest_krill_pnl_usd: number | string;
  latest_trade_span_hours: number | string;
  primary_token_symbol: string | null;
  audit_count: number;
  daily_cron_count: number;
  toxic_flag_count: number;
  first_seen_at: string;
  last_audited_at: string;
}

interface DbSnapshotRow {
  id: number;
  wallet_address: string;
  copyability_score: number;
  verdict: CopyabilityVerdict;
  alpha_decay_pct: number | string;
  median_hold_min: number | string;
  thin_pool_pct: number | string;
  avg_liquidity_usd: number | string;
  whale_pnl_usd: number | string;
  krill_pnl_usd: number | string;
  total_trades: number;
  trade_span_hours: number | string;
  source: 'user_audit' | 'daily_cron';
  audited_at: string;
}

function getSupabaseConfig(): {
  url: string | null;
  readKey: string | null;
  writeKey: string | null;
} {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');

  const writeKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();

  const readKey = (
    writeKey ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  return {
    url: url || null,
    readKey: readKey || null,
    writeKey: writeKey || null,
  };
}

export function isSupabaseWriteConfigured(): boolean {
  const { url, writeKey } = getSupabaseConfig();
  return Boolean(url && writeKey);
}

export function isSupabaseReadConfigured(): boolean {
  const { url, readKey } = getSupabaseConfig();
  return Boolean(url && readKey);
}

async function sbRest<T>(
  path: string,
  opts: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    prefer?: string;
    requireWrite?: boolean;
  } = {}
): Promise<T> {
  const { url, readKey, writeKey } = getSupabaseConfig();
  const key = opts.requireWrite ? writeKey : readKey;
  if (!url || !key) {
    throw new Error(
      opts.requireWrite
        ? 'Supabase write credentials (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) are not configured.'
        : 'Supabase read credentials (SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY) are not configured.'
    );
  }

  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
  };
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts.prefer) {
    headers.Prefer = opts.prefer;
  }

  const res = await fetch(`${url}/rest/v1/${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase REST ${res.status} on ${path}: ${errText.slice(0, 240)}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

function toNum(v: number | string | null | undefined, fallback = 0): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mapSnapshot(row: DbSnapshotRow): ReputationSnapshot {
  return {
    id: row.id,
    copyabilityScore: toNum(row.copyability_score),
    verdict: row.verdict,
    alphaDecayPct: toNum(row.alpha_decay_pct),
    medianHoldMin: toNum(row.median_hold_min),
    thinPoolPct: toNum(row.thin_pool_pct),
    avgLiquidityUsd: toNum(row.avg_liquidity_usd),
    whalePnlUsd: toNum(row.whale_pnl_usd),
    krillPnlUsd: toNum(row.krill_pnl_usd),
    totalTrades: toNum(row.total_trades),
    tradeSpanHours: toNum(row.trade_span_hours),
    source: row.source,
    auditedAt: row.audited_at,
  };
}

function mapReputation(
  row: DbReputationRow,
  history?: ReputationSnapshot[]
): WhaleReputation {
  return {
    walletAddress: row.wallet_address,
    reputationScore: toNum(row.reputation_score),
    confidenceTier: row.confidence_tier,
    latestCopyabilityScore: toNum(row.latest_copyability_score),
    latestVerdict: row.latest_verdict,
    latestArchetype: row.latest_archetype ?? null,
    latestAlphaDecayPct: toNum(row.latest_alpha_decay_pct),
    latestMedianHoldMin: toNum(row.latest_median_hold_min),
    latestThinPoolPct: toNum(row.latest_thin_pool_pct),
    latestAvgLiquidityUsd: toNum(row.latest_avg_liquidity_usd),
    latestWhalePnlUsd: toNum(row.latest_whale_pnl_usd),
    latestKrillPnlUsd: toNum(row.latest_krill_pnl_usd),
    latestTradeSpanHours: toNum(row.latest_trade_span_hours),
    primaryTokenSymbol: row.primary_token_symbol ?? null,
    auditCount: toNum(row.audit_count),
    dailyCronCount: toNum(row.daily_cron_count),
    toxicFlagCount: toNum(row.toxic_flag_count),
    firstSeenAt: row.first_seen_at,
    lastAuditedAt: row.last_audited_at,
    history,
  };
}

function computeTradeSpanHours(audit: WalletAuditResponse): number {
  if (audit.trades.length < 2) return 0;
  let minTs = Infinity;
  let maxTs = -Infinity;
  for (const t of audit.trades) {
    if (t.timestamp > 0) {
      if (t.timestamp < minTs) minTs = t.timestamp;
      if (t.timestamp > maxTs) maxTs = t.timestamp;
    }
  }
  if (!Number.isFinite(minTs) || !Number.isFinite(maxTs) || maxTs <= minTs) {
    return 0;
  }
  return round2((maxTs - minTs) / 3600);
}

function detectPrimaryTokenSymbol(audit: WalletAuditResponse): string | null {
  const counts = new Map<string, number>();
  for (const t of audit.trades) {
    if (!t.tokenSymbol || t.tokenSymbol === 'SOL' || t.tokenSymbol === 'USDC' || t.tokenSymbol === 'USDT') {
      continue;
    }
    counts.set(t.tokenSymbol, (counts.get(t.tokenSymbol) || 0) + 1);
  }
  let topSymbol: string | null = null;
  let topCount = 0;
  for (const [sym, cnt] of counts.entries()) {
    if (cnt > topCount) {
      topCount = cnt;
      topSymbol = sym;
    }
  }
  return topSymbol;
}

/**
 * Deterministic rolling reputation:
 * - Exponentially recency-weighted mean of the latest 30 snapshots (decay = 0.85)
 * - Scar penalty: -3 pts per historical TOXIC_TRAP flag (capped at -15)
 * - Confidence tier: ESTABLISHED (>=5 audits or >=3 daily crons), PROVISIONAL (>=2), UNPROVEN (1)
 */
function computeRollingReputation(
  snapshotsNewestFirst: Array<{ copyabilityScore: number; verdict: CopyabilityVerdict }>,
  totalAuditCount: number,
  dailyCronCount: number,
  toxicFlagCount: number
): { reputationScore: number; confidenceTier: ReputationConfidenceTier } {
  if (snapshotsNewestFirst.length === 0) {
    return { reputationScore: 0, confidenceTier: 'UNPROVEN' };
  }

  let weightedSum = 0;
  let weightTotal = 0;
  const decay = 0.85;

  for (let i = 0; i < snapshotsNewestFirst.length; i++) {
    const w = Math.pow(decay, i);
    weightedSum += snapshotsNewestFirst[i].copyabilityScore * w;
    weightTotal += w;
  }

  const baseMean = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const scarPenalty = Math.min(15, toxicFlagCount * 3);
  const reputationScore = round2(Math.max(0, Math.min(100, baseMean - scarPenalty)));

  let confidenceTier: ReputationConfidenceTier = 'UNPROVEN';
  if (totalAuditCount >= 5 || dailyCronCount >= 3) {
    confidenceTier = 'ESTABLISHED';
  } else if (totalAuditCount >= 2) {
    confidenceTier = 'PROVISIONAL';
  }

  return { reputationScore, confidenceTier };
}

export async function getWalletReputation(
  walletAddress: string,
  includeHistory = true
): Promise<WhaleReputation | null> {
  if (!isSupabaseReadConfigured()) return null;

  try {
    const rows = await sbRest<DbReputationRow[]>(
      `${REPUTATION_TABLE}?wallet_address=eq.${encodeURIComponent(walletAddress)}&limit=1`
    );
    const row = rows[0];
    if (!row) return null;

    let history: ReputationSnapshot[] | undefined;
    if (includeHistory) {
      const snapRows = await sbRest<DbSnapshotRow[]>(
        `${SNAPSHOTS_TABLE}?wallet_address=eq.${encodeURIComponent(walletAddress)}&order=audited_at.desc&limit=14`
      );
      history = snapRows.map(mapSnapshot);
    }

    return mapReputation(row, history);
  } catch (err) {
    console.warn('[reputation] getWalletReputation failed:', err);
    return null;
  }
}

export async function getReputationsByWallets(
  walletAddresses: string[]
): Promise<Map<string, WhaleReputation>> {
  const result = new Map<string, WhaleReputation>();
  if (!isSupabaseReadConfigured() || walletAddresses.length === 0) return result;

  const unique = Array.from(new Set(walletAddresses.filter(Boolean))).slice(0, 50);
  if (unique.length === 0) return result;

  try {
    const inClause = unique.map((w) => `"${w.replace(/"/g, '')}"`).join(',');
    const rows = await sbRest<DbReputationRow[]>(
      `${REPUTATION_TABLE}?wallet_address=in.(${encodeURIComponent(inClause)})`
    );
    for (const row of rows) {
      result.set(row.wallet_address, mapReputation(row));
    }
  } catch (err) {
    console.warn('[reputation] getReputationsByWallets failed:', err);
  }

  return result;
}

export async function getReputationLeaderboard(
  limit = 30
): Promise<ReputationLeaderboardResponse> {
  const fetchedAt = new Date().toISOString();
  if (!isSupabaseReadConfigured()) {
    return {
      whales: [],
      stats: {
        totalTracked: 0,
        copyableCount: 0,
        cautionCount: 0,
        toxicCount: 0,
        lastUpdatedAt: null,
      },
      configured: false,
      fetchedAt,
    };
  }

  try {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = await sbRest<DbReputationRow[]>(
      `${REPUTATION_TABLE}?order=reputation_score.desc,audit_count.desc,last_audited_at.desc&limit=${safeLimit}`
    );
    const whales = rows.map((r) => mapReputation(r));

    let copyableCount = 0;
    let cautionCount = 0;
    let toxicCount = 0;
    let lastUpdatedAt: string | null = null;

    for (const w of whales) {
      if (w.latestVerdict === 'COPYABLE') copyableCount += 1;
      else if (w.latestVerdict === 'TOXIC_TRAP') toxicCount += 1;
      else cautionCount += 1;

      if (!lastUpdatedAt || w.lastAuditedAt > lastUpdatedAt) {
        lastUpdatedAt = w.lastAuditedAt;
      }
    }

    return {
      whales,
      stats: {
        totalTracked: whales.length,
        copyableCount,
        cautionCount,
        toxicCount,
        lastUpdatedAt,
      },
      configured: true,
      fetchedAt,
    };
  } catch (err) {
    console.warn('[reputation] getReputationLeaderboard failed:', err);
    return {
      whales: [],
      stats: {
        totalTracked: 0,
        copyableCount: 0,
        cautionCount: 0,
        toxicCount: 0,
        lastUpdatedAt: null,
      },
      configured: true,
      fetchedAt,
    };
  }
}

export async function getStalestTrackedWallets(limit = 20): Promise<string[]> {
  if (!isSupabaseReadConfigured()) return [];
  try {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = await sbRest<Array<{ wallet_address: string }>>(
      `${REPUTATION_TABLE}?select=wallet_address&order=last_audited_at.asc&limit=${safeLimit}`
    );
    return rows.map((r) => r.wallet_address).filter(Boolean);
  } catch (err) {
    console.warn('[reputation] getStalestTrackedWallets failed:', err);
    return [];
  }
}

/**
 * Persists a verified WalletAuditResponse into Supabase and returns the updated WhaleReputation.
 * Safely degrades to read-only if SUPABASE_SERVICE_ROLE_KEY is not configured.
 */
export async function recordWalletAuditSnapshot(
  audit: WalletAuditResponse,
  source: 'user_audit' | 'daily_cron'
): Promise<WhaleReputation | null> {
  if (audit.summary.totalTrades === 0) {
    return getWalletReputation(audit.walletAddress, true);
  }

  if (!isSupabaseWriteConfigured()) {
    return getWalletReputation(audit.walletAddress, true);
  }

  const nowIso = new Date().toISOString();
  const tradeSpanHours = computeTradeSpanHours(audit);
  const primaryTokenSymbol = detectPrimaryTokenSymbol(audit);

  try {
    // 1. Check existing profile + recent snapshots
    const existingRows = await sbRest<DbReputationRow[]>(
      `${REPUTATION_TABLE}?wallet_address=eq.${encodeURIComponent(audit.walletAddress)}&limit=1`,
      { requireWrite: true }
    );
    const existing = existingRows[0] ?? null;

    const recentSnapRows = await sbRest<DbSnapshotRow[]>(
      `${SNAPSHOTS_TABLE}?wallet_address=eq.${encodeURIComponent(audit.walletAddress)}&order=audited_at.desc&limit=30`,
      { requireWrite: true }
    );

    const dedupMs =
      source === 'daily_cron' ? DAILY_CRON_DEDUP_MS : USER_AUDIT_DEDUP_MS;
    const latestSameSource = recentSnapRows.find((s) => s.source === source);
    const isDuplicateWindow =
      latestSameSource != null &&
      Date.now() - Date.parse(latestSameSource.audited_at) < dedupMs;

    const shouldInsertSnapshot = !isDuplicateWindow;
    const isToxic = audit.breakdown.verdict === 'TOXIC_TRAP';

    const nextAuditCount = existing
      ? existing.audit_count + (shouldInsertSnapshot ? 1 : 0)
      : 1;
    const nextDailyCronCount = existing
      ? existing.daily_cron_count +
        (shouldInsertSnapshot && source === 'daily_cron' ? 1 : 0)
      : source === 'daily_cron'
        ? 1
        : 0;
    const nextToxicCount = existing
      ? existing.toxic_flag_count + (shouldInsertSnapshot && isToxic ? 1 : 0)
      : isToxic
        ? 1
        : 0;

    const snapsForFormula: Array<{
      copyabilityScore: number;
      verdict: CopyabilityVerdict;
    }> = shouldInsertSnapshot
      ? [
          {
            copyabilityScore: audit.breakdown.score,
            verdict: audit.breakdown.verdict,
          },
          ...recentSnapRows.slice(0, 29).map((s) => ({
            copyabilityScore: toNum(s.copyability_score),
            verdict: s.verdict,
          })),
        ]
      : recentSnapRows.length > 0
        ? recentSnapRows.map((s) => ({
            copyabilityScore: toNum(s.copyability_score),
            verdict: s.verdict,
          }))
        : [
            {
              copyabilityScore: audit.breakdown.score,
              verdict: audit.breakdown.verdict,
            },
          ];

    const { reputationScore, confidenceTier } = computeRollingReputation(
      snapsForFormula,
      nextAuditCount,
      nextDailyCronCount,
      nextToxicCount
    );

    // 2. Upsert parent reputation row first (satisfies FK on snapshots table)
    const upsertPayload = {
      wallet_address: audit.walletAddress,
      reputation_score: reputationScore,
      confidence_tier: confidenceTier,
      latest_copyability_score: Math.round(audit.breakdown.score),
      latest_verdict: audit.breakdown.verdict,
      latest_archetype: existing?.latest_archetype ?? null,
      latest_alpha_decay_pct: round2(audit.summary.alphaDecayPct),
      latest_median_hold_min: round2(audit.breakdown.medianHoldMinutes),
      latest_thin_pool_pct: round2(audit.breakdown.thinPoolTradePct),
      latest_avg_liquidity_usd: round2(audit.summary.avgPoolLiquidityUsd),
      latest_whale_pnl_usd: round2(audit.summary.whaleRealizedPnlUsd),
      latest_krill_pnl_usd: round2(audit.summary.krillRealizedPnlUsd),
      latest_trade_span_hours: tradeSpanHours,
      primary_token_symbol:
        primaryTokenSymbol ?? existing?.primary_token_symbol ?? null,
      audit_count: nextAuditCount,
      daily_cron_count: nextDailyCronCount,
      toxic_flag_count: nextToxicCount,
      first_seen_at: existing?.first_seen_at ?? nowIso,
      last_audited_at: nowIso,
      updated_at: nowIso,
    };

    const upsertedRows = await sbRest<DbReputationRow[]>(
      `${REPUTATION_TABLE}?on_conflict=wallet_address`,
      {
        method: 'POST',
        body: [upsertPayload],
        prefer: 'resolution=merge-duplicates,return=representation',
        requireWrite: true,
      }
    );

    // 3. Insert snapshot if outside dedup window
    let insertedSnap: DbSnapshotRow | null = null;
    if (shouldInsertSnapshot) {
      const inserted = await sbRest<DbSnapshotRow[]>(SNAPSHOTS_TABLE, {
        method: 'POST',
        body: [
          {
            wallet_address: audit.walletAddress,
            copyability_score: Math.round(audit.breakdown.score),
            verdict: audit.breakdown.verdict,
            latency_sec: Math.round(audit.summary.latencySec),
            clip_size_usd: Math.round(audit.summary.clipSizeUsd),
            alpha_decay_pct: round2(audit.summary.alphaDecayPct),
            median_hold_min: round2(audit.breakdown.medianHoldMinutes),
            thin_pool_pct: round2(audit.breakdown.thinPoolTradePct),
            avg_liquidity_usd: round2(audit.summary.avgPoolLiquidityUsd),
            whale_pnl_usd: round2(audit.summary.whaleRealizedPnlUsd),
            krill_pnl_usd: round2(audit.summary.krillRealizedPnlUsd),
            total_trades: audit.summary.totalTrades,
            matched_round_trips: audit.summary.matchedRoundTrips,
            win_rate_pct: round2(audit.summary.winRatePct),
            trade_span_hours: tradeSpanHours,
            source,
            audited_at: nowIso,
          },
        ],
        prefer: 'return=representation',
        requireWrite: true,
      });
      insertedSnap = inserted[0] ?? null;
    }

    const combinedHistory = [
      ...(insertedSnap ? [mapSnapshot(insertedSnap)] : []),
      ...recentSnapRows.slice(0, 13).map(mapSnapshot),
    ];

    const finalRow = upsertedRows[0] ?? (upsertPayload as unknown as DbReputationRow);
    return mapReputation(finalRow, combinedHistory);
  } catch (err) {
    console.warn('[reputation] recordWalletAuditSnapshot failed:', err);
    return getWalletReputation(audit.walletAddress, true);
  }
}

export async function recordAutopsyArchetype(
  walletAddress: string,
  archetype: WhaleArchetype
): Promise<void> {
  if (!isSupabaseWriteConfigured() || !walletAddress) return;
  try {
    await sbRest(
      `${REPUTATION_TABLE}?wallet_address=eq.${encodeURIComponent(walletAddress)}`,
      {
        method: 'PATCH',
        body: {
          latest_archetype: archetype,
          updated_at: new Date().toISOString(),
        },
        requireWrite: true,
      }
    );
  } catch (err) {
    console.warn('[reputation] recordAutopsyArchetype failed:', err);
  }
}
