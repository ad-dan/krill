import {
  getPoolMinuteOhlcv,
  getPoolsMulti,
  getTokensMulti,
  getWalletBalances,
  getWalletTrades,
} from '@/lib/coingecko';
import { buildWalletAudit } from '@/lib/quant/copyEngine';
import type { KrillShield, OhlcvCandle, WalletAuditResponse } from '@/lib/types';

export interface RunLiveAuditOptions {
  walletAddress: string;
  latencySec?: number;
  clipSizeUsd?: number;
  shield?: KrillShield | null;
  includeBalances?: boolean;
}

/**
 * Shared deterministic audit pipeline used by both /api/audit and /api/cron/refresh-whales.
 * Fetches live CoinGecko swaps, pool liquidity, token metadata, and 1m OHLCV,
 * then computes deterministic copy-trade simulation and Copyability Score.
 */
export async function runLiveWalletAudit(
  opts: RunLiveAuditOptions
): Promise<WalletAuditResponse> {
  const {
    walletAddress,
    latencySec = 10,
    clipSizeUsd = 25,
    shield = null,
    includeBalances = true,
  } = opts;

  const [rawTrades, holdings] = await Promise.all([
    getWalletTrades(walletAddress),
    includeBalances
      ? getWalletBalances(walletAddress).catch((err) => {
          console.warn('[auditRunner] balances fetch failed (non-fatal):', err);
          return [];
        })
      : Promise.resolve([]),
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
      shield,
    });

    return {
      ...emptyAudit,
      warnings: [
        'No recent Solana DEX swaps were returned by CoinGecko for this wallet.',
      ],
    };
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

  return buildWalletAudit({
    walletAddress,
    rawTrades,
    poolsMap,
    tokensMap,
    ohlcvByPool,
    holdings,
    latencySec,
    clipSizeUsd,
    shield,
  });
}
