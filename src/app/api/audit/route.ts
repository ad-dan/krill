import { NextResponse } from 'next/server';
import {
  getPoolMinuteOhlcv,
  getPoolsMulti,
  getTokensMulti,
  getWalletBalances,
  getWalletTrades,
} from '@/lib/coingecko';
import { buildWalletAudit } from '@/lib/quant/copyEngine';
import type { KrillShield, OhlcvCandle } from '@/lib/types';

export const maxDuration = 60;

const BASE58_SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface AuditRequestBody {
  walletAddress?: string;
  latencySec?: number;
  clipSizeUsd?: number;
  shield?: KrillShield | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as AuditRequestBody | null;
    const walletAddress = body?.walletAddress?.trim() || '';

    if (!BASE58_SOLANA_REGEX.test(walletAddress)) {
      return NextResponse.json(
        { error: 'Please provide a valid Solana wallet address (base58, 32-44 chars).' },
        { status: 400 }
      );
    }

    const latencySec =
      typeof body?.latencySec === 'number' && Number.isFinite(body.latencySec)
        ? body.latencySec
        : 10;
    const clipSizeUsd =
      typeof body?.clipSizeUsd === 'number' && Number.isFinite(body.clipSizeUsd)
        ? body.clipSizeUsd
        : 100;

    // Fetch wallet trades and current balances in parallel
    const [rawTrades, holdings] = await Promise.all([
      getWalletTrades(walletAddress),
      getWalletBalances(walletAddress).catch((err) => {
        console.warn('[api/audit] balances fetch failed (non-fatal):', err);
        return [];
      }),
    ]);

    if (rawTrades.length === 0) {
      const emptyAudit = buildWalletAudit({
        walletAddress,
        rawTrades: [],
        poolsMap: new Map(),
        tokensMap: new Map(),
        ohlcvByPool: new Map(),
        holdings,
        latencySec,
        clipSizeUsd,
        shield: body?.shield ?? null,
      });

      return NextResponse.json({
        ...emptyAudit,
        warnings: [
          'No recent Solana DEX swaps were returned by CoinGecko for this wallet.',
        ],
      });
    }

    // Collect unique pools & tokens for batch enrichment
    const poolCounts = new Map<string, number>();
    const tokenAddresses = new Set<string>();
    for (const trade of rawTrades) {
      if (trade.poolAddress) {
        poolCounts.set(trade.poolAddress, (poolCounts.get(trade.poolAddress) || 0) + 1);
      }
      if (trade.fromTokenAddress) tokenAddresses.add(trade.fromTokenAddress);
      if (trade.toTokenAddress) tokenAddresses.add(trade.toTokenAddress);
    }

    const uniquePools = Array.from(poolCounts.keys());

    // Fetch pool snapshots & token metadata in parallel
    const [poolsMap, tokensMap] = await Promise.all([
      getPoolsMulti(uniquePools),
      getTokensMulti(Array.from(tokenAddresses)),
    ]);

    // Fetch 1-minute OHLCV for the top 6 most-traded pools (rate-limit friendly)
    const topPoolsForOhlcv = Array.from(poolCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([addr]) => addr);

    const ohlcvSettled = await Promise.allSettled(
      topPoolsForOhlcv.map(async (poolAddr) => {
        const candles = await getPoolMinuteOhlcv(poolAddr, 100);
        return [poolAddr, candles] as const;
      })
    );

    const ohlcvByPool = new Map<string, OhlcvCandle[]>();
    for (const res of ohlcvSettled) {
      if (res.status === 'fulfilled' && res.value[1].length > 0) {
        ohlcvByPool.set(res.value[0], res.value[1]);
      }
    }

    const audit = buildWalletAudit({
      walletAddress,
      rawTrades,
      poolsMap,
      tokensMap,
      ohlcvByPool,
      holdings,
      latencySec,
      clipSizeUsd,
      shield: body?.shield ?? null,
    });

    return NextResponse.json(audit);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to audit Solana wallet.';
    console.error('[api/audit] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
