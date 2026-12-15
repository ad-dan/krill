import { connection, NextResponse } from 'next/server';
import { runLiveWalletAudit } from '@/lib/auditRunner';
import {
  getTokenTopTraders,
  getTrendingSolanaPools,
  WRAPPED_SOL_MINT,
} from '@/lib/coingecko';
import { USDC_MINT } from '@/lib/jupiter';
import {
  getStalestTrackedWallets,
  isSupabaseWriteConfigured,
  recordWalletAuditSnapshot,
} from '@/lib/reputation';

export const maxDuration = 60;

const SKIP_BASE_MINTS = new Set([
  WRAPPED_SOL_MINT,
  USDC_MINT,
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
]);

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // Allow local dev testing when CRON_SECRET is unset; require it in production
    return process.env.NODE_ENV !== 'production';
  }
  const authHeader = request.headers.get('authorization') || '';
  return authHeader === `Bearer ${secret}`;
}

async function discoverFreshTrendingWallets(maxCount = 8): Promise<string[]> {
  try {
    const pools = await getTrendingSolanaPools(1);
    const selectedPools = [];
    const seenTokens = new Set<string>();

    for (const pool of pools) {
      if (!pool.baseTokenAddress || SKIP_BASE_MINTS.has(pool.baseTokenAddress)) {
        continue;
      }
      if (seenTokens.has(pool.baseTokenAddress)) continue;
      seenTokens.add(pool.baseTokenAddress);
      selectedPools.push(pool);
      if (selectedPools.length >= 4) break;
    }

    const settled = await Promise.allSettled(
      selectedPools.map((pool) =>
        getTokenTopTraders(pool.baseTokenAddress, pool.address, pool.name, 3)
      )
    );

    const wallets: string[] = [];
    const seen = new Set<string>();
    for (const res of settled) {
      if (res.status !== 'fulfilled') continue;
      for (const trader of res.value) {
        if (trader.buyCount + trader.sellCount === 0) continue;
        if (seen.has(trader.address)) continue;
        seen.add(trader.address);
        wallets.push(trader.address);
        if (wallets.length >= maxCount) return wallets;
      }
    }
    return wallets;
  } catch (err) {
    console.warn('[cron/refresh-whales] trending discovery failed:', err);
    return [];
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleRefresh(request: Request) {
  await connection();

  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized cron request.' }, { status: 401 });
  }

  if (!isSupabaseWriteConfigured()) {
    return NextResponse.json(
      {
        error:
          'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set to persist daily whale audits.',
      },
      { status: 503 }
    );
  }

  const startedAt = Date.now();
  const { searchParams } = new URL(request.url);
  const requestedLimit = Number(searchParams.get('limit') || '16');
  const maxWallets = Math.max(
    1,
    Math.min(25, Number.isFinite(requestedLimit) ? Math.round(requestedLimit) : 16)
  );

  // Combine stalest tracked whales + fresh trending whales
  const [staleTracked, trendingWallets] = await Promise.all([
    getStalestTrackedWallets(maxWallets),
    discoverFreshTrendingWallets(8),
  ]);

  const targetWallets: string[] = [];
  const seen = new Set<string>();
  for (const w of [...staleTracked, ...trendingWallets]) {
    if (!w || seen.has(w)) continue;
    seen.add(w);
    targetWallets.push(w);
    if (targetWallets.length >= maxWallets) break;
  }

  const results: Array<{
    walletAddress: string;
    ok: boolean;
    reputationScore?: number;
    copyabilityScore?: number;
    verdict?: string;
    totalTrades?: number;
    error?: string;
  }> = [];

  // Process in small batches of 2 to respect CoinGecko Pro rate limits & serverless timeout
  const batchSize = 2;
  for (let i = 0; i < targetWallets.length; i += batchSize) {
    // Stop early if approaching 50s safety ceiling
    if (Date.now() - startedAt > 48_000) break;

    const batch = targetWallets.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      batch.map(async (walletAddress) => {
        const audit = await runLiveWalletAudit({
          walletAddress,
          latencySec: 10,
          clipSizeUsd: 25,
          shield: null,
          includeBalances: false,
        });
        const rep = await recordWalletAuditSnapshot(audit, 'daily_cron');
        return { walletAddress, audit, rep };
      })
    );

    for (let j = 0; j < settled.length; j++) {
      const res = settled[j];
      const walletAddress = batch[j];
      if (res.status === 'fulfilled') {
        results.push({
          walletAddress,
          ok: true,
          reputationScore: res.value.rep?.reputationScore,
          copyabilityScore: res.value.audit.breakdown.score,
          verdict: res.value.audit.breakdown.verdict,
          totalTrades: res.value.audit.summary.totalTrades,
        });
      } else {
        results.push({
          walletAddress,
          ok: false,
          error:
            res.reason instanceof Error
              ? res.reason.message
              : 'Audit failed',
        });
      }
    }

    if (i + batchSize < targetWallets.length) {
      await sleep(350);
    }
  }

  const refreshed = results.filter((r) => r.ok).length;
  const failed = results.length - refreshed;

  return NextResponse.json({
    ok: true,
    cadence: '24h',
    attempted: results.length,
    refreshed,
    failed,
    durationMs: Date.now() - startedAt,
    ranAt: new Date().toISOString(),
    results,
  });
}

export async function GET(request: Request) {
  return handleRefresh(request);
}

export async function POST(request: Request) {
  return handleRefresh(request);
}
