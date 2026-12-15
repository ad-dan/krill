import { connection, NextResponse } from 'next/server';
import {
  getTokenTopTraders,
  getTrendingSolanaPools,
  WRAPPED_SOL_MINT,
} from '@/lib/coingecko';
import { USDC_MINT } from '@/lib/jupiter';
import { getReputationsByWallets } from '@/lib/reputation';
import type { WhaleCandidate } from '@/lib/types';

export const maxDuration = 60;

const SKIP_BASE_MINTS = new Set([
  WRAPPED_SOL_MINT,
  USDC_MINT,
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
]);

export async function GET() {
  await connection();
  try {
    const pools = await getTrendingSolanaPools(1);

    // Pick top 5 distinct trending non-stable base tokens
    const selectedPools = [];
    const seenTokens = new Set<string>();
    for (const pool of pools) {
      if (!pool.baseTokenAddress || SKIP_BASE_MINTS.has(pool.baseTokenAddress)) {
        continue;
      }
      if (seenTokens.has(pool.baseTokenAddress)) continue;
      seenTokens.add(pool.baseTokenAddress);
      selectedPools.push(pool);
      if (selectedPools.length >= 5) break;
    }

    const settled = await Promise.allSettled(
      selectedPools.map((pool) =>
        getTokenTopTraders(pool.baseTokenAddress, pool.address, pool.name, 4)
      )
    );

    const byWallet = new Map<string, WhaleCandidate>();
    for (const res of settled) {
      if (res.status !== 'fulfilled') continue;
      for (const trader of res.value) {
        if (trader.buyCount + trader.sellCount === 0) continue;
        const existing = byWallet.get(trader.address);
        if (!existing || trader.realizedPnlUsd > existing.realizedPnlUsd) {
          byWallet.set(trader.address, trader);
        }
      }
    }

    const baseWhales = Array.from(byWallet.values())
      .sort((a, b) => b.realizedPnlUsd - a.realizedPnlUsd)
      .slice(0, 12);

    const repMap = await getReputationsByWallets(baseWhales.map((w) => w.address));
    const whales = baseWhales.map((w) => ({
      ...w,
      reputation: repMap.get(w.address) ?? null,
    }));

    return NextResponse.json({
      whales,
      poolCount: selectedPools.length,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to discover trending whales.';
    console.error('[api/discover] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
