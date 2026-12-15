import type {
  AuditSummary,
  CopyabilityBreakdown,
  CopyabilityVerdict,
  DecayPoint,
  EquityPoint,
  HoldingPosition,
  KrillShield,
  OhlcvCandle,
  PoolSnapshot,
  RawWalletTrade,
  SimulatedTrade,
  WalletAuditResponse,
} from '../types';

export interface QuantAuditInput {
  walletAddress: string;
  rawTrades: RawWalletTrade[];
  poolsMap: Map<string, PoolSnapshot>;
  tokensMap: Map<string, { symbol: string; name: string; priceUsd: number }>;
  ohlcvByPool: Map<string, OhlcvCandle[]>;
  holdings: HoldingPosition[];
  latencySec: number;
  clipSizeUsd: number;
  shield?: KrillShield | null;
}

const DECAY_LATENCIES_SEC = [0, 3, 10, 30, 60, 180] as const;
const THIN_POOL_THRESHOLD_USD = 100_000;
const FALLBACK_LIQUIDITY_USD = 25_000;
const BASE_DEX_FEE_BPS = 30; // 0.30% typical Solana AMM fee

const KNOWN_SYMBOLS: Record<string, string> = {
  So11111111111111111111111111111111111111112: 'SOL',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function resolveTradeToken(
  trade: RawWalletTrade,
  poolsMap: Map<string, PoolSnapshot>,
  tokensMap: Map<string, { symbol: string; name: string; priceUsd: number }>
): { tokenAddress: string; tokenSymbol: string; whalePriceUsd: number; tokenAmount: number } {
  const isBuy = trade.kind === 'buy';
  const tokenAddress = isBuy ? trade.toTokenAddress : trade.fromTokenAddress;
  const tokenAmount = isBuy ? trade.toTokenAmount : trade.fromTokenAmount;
  let whalePriceUsd = isBuy ? trade.priceToUsd : trade.priceFromUsd;

  if (whalePriceUsd <= 0 && tokenAmount > 0 && trade.volumeUsd > 0) {
    whalePriceUsd = trade.volumeUsd / tokenAmount;
  }

  const tokenInfo = tokensMap.get(tokenAddress);
  const pool = poolsMap.get(trade.poolAddress);

  let tokenSymbol =
    tokenInfo?.symbol ||
    KNOWN_SYMBOLS[tokenAddress] ||
    (pool && pool.baseTokenAddress === tokenAddress
      ? pool.name.split('/')[0]?.trim()
      : undefined) ||
    (tokenAddress ? tokenAddress.slice(0, 6) : 'TOKEN');

  if (!tokenSymbol) {
    tokenSymbol = 'TOKEN';
  }

  return { tokenAddress, tokenSymbol, whalePriceUsd, tokenAmount };
}

/**
 * Computes deterministic follower slippage in basis points for a given clip size
 * using a constant-product AMM impact curve + base DEX fee.
 */
function computeSlippageBps(clipSizeUsd: number, poolLiquidityUsd: number): number {
  const effectiveLiquidity =
    poolLiquidityUsd > 0 ? poolLiquidityUsd : FALLBACK_LIQUIDITY_USD;
  // One-sided reserve in a 50/50 AMM pool is ~L/2
  const oneSideReserve = Math.max(effectiveLiquidity / 2, 1000);
  const impactRatio = clipSizeUsd / (oneSideReserve + clipSizeUsd);
  const impactBps = impactRatio * 10_000;
  return clamp(Math.round(BASE_DEX_FEE_BPS + impactBps), BASE_DEX_FEE_BPS, 3500);
}

/**
 * Finds the candle containing or immediately nearest to `ts` (within maxGapSec).
 */
function findNearestCandle(
  candles: OhlcvCandle[],
  ts: number,
  maxGapSec = 300
): OhlcvCandle | null {
  if (candles.length === 0) return null;
  let best: OhlcvCandle | null = null;
  let bestDist = Infinity;

  // Binary search for efficiency
  let lo = 0;
  let hi = candles.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = candles[mid];
    if (ts >= c.timestamp && ts < c.timestamp + 60) {
      return c;
    }
    const dist = Math.abs(c.timestamp - ts);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
    if (c.timestamp < ts) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return bestDist <= maxGapSec ? best : null;
}

/**
 * Computes adverse latency price drift in basis points for a follower entering
 * `latencySec` after the whale.
 * Positive bps = adverse to follower (higher buy price or lower sell price).
 * Negative bps = favorable to follower.
 */
function computeLatencyDriftBps(
  trade: RawWalletTrade,
  latencySec: number,
  poolLiquidityUsd: number,
  candles: OhlcvCandle[] | undefined
): number {
  if (latencySec <= 0) return 0;

  const effectiveLiquidity =
    poolLiquidityUsd > 0 ? poolLiquidityUsd : FALLBACK_LIQUIDITY_USD;

  // Immediate on-chain AMM impact left behind by the whale's own swap
  const whaleImpactRatio =
    trade.volumeUsd / (effectiveLiquidity / 2 + Math.max(trade.volumeUsd, 1));
  // Follower catches a fraction of whale's own impact once the next slot lands
  const whaleWakeBps = clamp(
    whaleImpactRatio * 10_000 * 0.45 * (1 - Math.exp(-latencySec / 8)),
    0,
    900
  );

  let marketDriftBps = 0;
  let usedOhlcv = false;

  if (candles && candles.length > 0) {
    const entryCandle = findNearestCandle(candles, trade.timestamp, 180);
    const targetTs = trade.timestamp + latencySec;
    const targetCandle = findNearestCandle(candles, targetTs, 300);

    if (entryCandle && targetCandle && entryCandle.open > 0) {
      usedOhlcv = true;
      const entryOffsetFrac = clamp((trade.timestamp - entryCandle.timestamp) / 60, 0, 1);
      const entryInterp =
        entryCandle.open + entryOffsetFrac * (entryCandle.close - entryCandle.open);

      const targetOffsetFrac = clamp((targetTs - targetCandle.timestamp) / 60, 0, 1);
      const targetInterp =
        targetCandle.open + targetOffsetFrac * (targetCandle.close - targetCandle.open);

      if (entryInterp > 0 && targetInterp > 0) {
        const rawReturnBps = ((targetInterp - entryInterp) / entryInterp) * 10_000;
        // On a buy, price going UP is adverse (+). On a sell, price going DOWN is adverse (+).
        marketDriftBps = trade.kind === 'buy' ? rawReturnBps : -rawReturnBps;
      }
    }
  }

  if (!usedOhlcv) {
    // Deterministic fallback when trade is older than available 1m OHLCV window:
    // Thin pools experience sharper post-signal momentum/MEV drift than deep pools.
    const thinFactor = effectiveLiquidity < THIN_POOL_THRESHOLD_USD ? 18 : 6;
    marketDriftBps = thinFactor * Math.sqrt(latencySec / 10);
  }

  return clamp(Math.round(marketDriftBps + whaleWakeBps), -400, 2500);
}

interface FifoLot {
  timestamp: number;
  whaleQty: number;
  whalePrice: number;
  krillQty: number;
  krillPrice: number;
  whaleOriginalTokenQty: number;
}

interface SimulationRunResult {
  trades: SimulatedTrade[];
  equitySeries: EquityPoint[];
  buyCount: number;
  matchedRoundTrips: number;
  winningRoundTrips: number;
  whaleRealizedPnlUsd: number;
  krillRealizedPnlUsd: number;
  totalDeployedUsd: number;
  closedCostBasisUsd: number;
  whaleRoiPct: number;
  krillRoiPct: number;
  holdDurationsMin: number[];
  avgSlippageBps: number;
  usedMarkToMarket: boolean;
}

function runSimulationAtLatency(
  sortedTrades: RawWalletTrade[],
  poolsMap: Map<string, PoolSnapshot>,
  tokensMap: Map<string, { symbol: string; name: string; priceUsd: number }>,
  ohlcvByPool: Map<string, OhlcvCandle[]>,
  latencySec: number,
  clipSizeUsd: number,
  shield?: KrillShield | null
): SimulationRunResult {
  const inventory = new Map<string, FifoLot[]>();
  const simulatedTrades: SimulatedTrade[] = [];
  const holdDurationsMin: number[] = [];

  let buyCount = 0;
  let matchedRoundTrips = 0;
  let winningRoundTrips = 0;
  let whaleCumPnl = 0;
  let krillCumPnl = 0;
  let totalDeployedUsd = 0;
  let closedCostBasisUsd = 0;
  let totalSlippageBps = 0;

  const equitySeries: EquityPoint[] = [];

  for (const trade of sortedTrades) {
    const pool = poolsMap.get(trade.poolAddress);
    const poolLiquidityUsd = pool?.reserveUsd ?? 0;
    const { tokenAddress, tokenSymbol, whalePriceUsd, tokenAmount } =
      resolveTradeToken(trade, poolsMap, tokensMap);

    const candles = ohlcvByPool.get(trade.poolAddress);
    const latencyDriftBps = computeLatencyDriftBps(
      trade,
      latencySec,
      poolLiquidityUsd,
      candles
    );
    const slippageBps = computeSlippageBps(clipSizeUsd, poolLiquidityUsd);
    const totalDragBps = latencyDriftBps + slippageBps;
    totalSlippageBps += slippageBps;

    const krillFillPriceUsd =
      whalePriceUsd > 0
        ? trade.kind === 'buy'
          ? Math.max(whalePriceUsd * 0.5, whalePriceUsd * (1 + totalDragBps / 10_000))
          : Math.max(whalePriceUsd * 0.05, whalePriceUsd * (1 - totalDragBps / 10_000))
        : 0;

    let blockedByShield = false;
    if (shield) {
      const failsLiquidity =
        poolLiquidityUsd > 0
          ? poolLiquidityUsd < shield.minPoolLiquidityUsd
          : shield.skipThinPools;
      const failsSlippage = slippageBps > shield.maxSlippageBps;
      blockedByShield = failsLiquidity || failsSlippage;
    }

    let whalePnlUsd = 0;
    let krillPnlUsd = 0;

    if (trade.kind === 'buy' && whalePriceUsd > 0 && krillFillPriceUsd > 0) {
      const lots = inventory.get(tokenAddress) || [];
      lots.push({
        timestamp: trade.timestamp,
        whaleQty: clipSizeUsd / whalePriceUsd,
        whalePrice: whalePriceUsd,
        krillQty: clipSizeUsd / krillFillPriceUsd,
        krillPrice: krillFillPriceUsd,
        whaleOriginalTokenQty: Math.max(tokenAmount, 1e-9),
      });
      inventory.set(tokenAddress, lots);
      buyCount += 1;
      totalDeployedUsd += clipSizeUsd;
    } else if (trade.kind === 'sell' && whalePriceUsd > 0 && krillFillPriceUsd > 0) {
      const lots = inventory.get(tokenAddress);
      if (lots && lots.length > 0) {
        // Match proportionally against open FIFO lots using whale's sold token amount
        let remainingToSell = Math.max(tokenAmount, 0);
        let soldAny = false;

        while (lots.length > 0 && remainingToSell > 1e-12) {
          const lot = lots[0];
          const consumeOriginal = Math.min(lot.whaleOriginalTokenQty, remainingToSell);
          const frac = clamp(consumeOriginal / lot.whaleOriginalTokenQty, 0, 1);

          const wSoldQty = lot.whaleQty * frac;
          const kSoldQty = lot.krillQty * frac;

          whalePnlUsd += wSoldQty * (whalePriceUsd - lot.whalePrice);
          krillPnlUsd += kSoldQty * (krillFillPriceUsd - lot.krillPrice);
          closedCostBasisUsd += wSoldQty * lot.whalePrice;

          const holdMin = Math.max(0.1, (trade.timestamp - lot.timestamp) / 60);
          holdDurationsMin.push(holdMin);
          soldAny = true;

          remainingToSell -= consumeOriginal;
          if (frac >= 0.999) {
            lots.shift();
          } else {
            lot.whaleOriginalTokenQty -= consumeOriginal;
            lot.whaleQty -= wSoldQty;
            lot.krillQty -= kSoldQty;
          }
        }

        if (soldAny) {
          matchedRoundTrips += 1;
          if (whalePnlUsd > 0) {
            winningRoundTrips += 1;
          }
          whaleCumPnl += whalePnlUsd;
          krillCumPnl += krillPnlUsd;
        }
      }
    }

    const date = new Date(trade.timestamp * 1000);
    const label = `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(
      date.getUTCDate()
    ).padStart(2, '0')} ${String(date.getUTCHours()).padStart(2, '0')}:${String(
      date.getUTCMinutes()
    ).padStart(2, '0')}`;

    equitySeries.push({
      timestamp: trade.timestamp,
      label,
      whaleCumPnl: round2(whaleCumPnl),
      krillCumPnl: round2(krillCumPnl),
    });

    simulatedTrades.push({
      txHash: trade.txHash,
      timestamp: trade.timestamp,
      isoTimestamp: trade.isoTimestamp,
      kind: trade.kind,
      tokenAddress,
      tokenSymbol,
      poolAddress: trade.poolAddress,
      poolDex: trade.poolDex,
      poolLiquidityUsd: round2(poolLiquidityUsd),
      whalePriceUsd,
      whaleVolumeUsd: round2(trade.volumeUsd),
      krillFillPriceUsd,
      latencyDriftBps,
      slippageBps,
      totalDragBps,
      whalePnlUsd: round2(whalePnlUsd),
      krillPnlUsd: round2(krillPnlUsd),
      blockedByShield,
    });
  }

  // Fallback when a wallet has 0 completed buy->sell round trips in the latest 100 trades:
  // Mark remaining open buys to current live CoinGecko spot price so the user sees honest MTM PnL.
  let usedMarkToMarket = false;
  if (matchedRoundTrips === 0 && inventory.size > 0) {
    let mtmWhalePnl = 0;
    let mtmKrillPnl = 0;
    let mtmCostBasisUsd = 0;
    const nowSec = Math.floor(Date.now() / 1000);

    for (const [tokenAddr, lots] of inventory.entries()) {
      const spotPrice = tokensMap.get(tokenAddr)?.priceUsd ?? 0;
      if (spotPrice <= 0) continue;

      for (const lot of lots) {
        usedMarkToMarket = true;
        mtmWhalePnl += lot.whaleQty * (spotPrice - lot.whalePrice);
        mtmKrillPnl += lot.krillQty * (spotPrice - lot.krillPrice);
        mtmCostBasisUsd += lot.whaleQty * lot.whalePrice;
        holdDurationsMin.push(Math.max(1, (nowSec - lot.timestamp) / 60));
      }
    }

    if (usedMarkToMarket) {
      whaleCumPnl = mtmWhalePnl;
      krillCumPnl = mtmKrillPnl;
      closedCostBasisUsd = mtmCostBasisUsd;
      if (equitySeries.length > 0) {
        equitySeries.push({
          timestamp: nowSec,
          label: 'Mark-to-Market',
          whaleCumPnl: round2(whaleCumPnl),
          krillCumPnl: round2(krillCumPnl),
        });
      }
    }
  }

  const whaleRoiPct =
    closedCostBasisUsd > 0 ? round2((whaleCumPnl / closedCostBasisUsd) * 100) : 0;
  const krillRoiPct =
    closedCostBasisUsd > 0 ? round2((krillCumPnl / closedCostBasisUsd) * 100) : 0;

  return {
    trades: simulatedTrades,
    equitySeries,
    buyCount,
    matchedRoundTrips,
    winningRoundTrips,
    whaleRealizedPnlUsd: round2(whaleCumPnl),
    krillRealizedPnlUsd: round2(krillCumPnl),
    totalDeployedUsd: round2(totalDeployedUsd),
    closedCostBasisUsd: round2(closedCostBasisUsd),
    whaleRoiPct,
    krillRoiPct,
    holdDurationsMin,
    avgSlippageBps:
      simulatedTrades.length > 0
        ? Math.round(totalSlippageBps / simulatedTrades.length)
        : 0,
    usedMarkToMarket,
  };
}

function computeRetentionAndDecay(
  whalePnl: number,
  krillPnl: number,
  totalDeployedUsd: number
): { alphaRetentionPct: number; alphaDecayPct: number } {
  if (whalePnl > 1) {
    const retention = clamp((krillPnl / whalePnl) * 100, -100, 120);
    const decay = clamp(100 - retention, 0, 200);
    return {
      alphaRetentionPct: round2(retention),
      alphaDecayPct: round2(decay),
    };
  }

  // When whale PnL is <= 0, measure execution drag as % of deployed capital
  const dragUsd = Math.max(0, whalePnl - krillPnl);
  const dragPct =
    totalDeployedUsd > 0 ? clamp((dragUsd / totalDeployedUsd) * 100, 0, 100) : 0;
  return {
    alphaRetentionPct: round2(clamp(100 - dragPct * 4, 0, 100)),
    alphaDecayPct: round2(clamp(dragPct * 4, 0, 100)),
  };
}

function computeCopyabilityBreakdown(params: {
  decayCurve: DecayPoint[];
  avgPoolLiquidityUsd: number;
  thinPoolTradePct: number;
  medianHoldMinutes: number;
  winRatePct: number;
  matchedRoundTrips: number;
  whaleRealizedPnlUsd: number;
  krillRealizedPnlUsd: number;
}): CopyabilityBreakdown {
  const {
    decayCurve,
    avgPoolLiquidityUsd,
    thinPoolTradePct,
    medianHoldMinutes,
    winRatePct,
    matchedRoundTrips,
    whaleRealizedPnlUsd,
    krillRealizedPnlUsd,
  } = params;

  const at10s = decayCurve.find((d) => d.latencySec === 10) ?? decayCurve[0];
  const at30s = decayCurve.find((d) => d.latencySec === 30) ?? decayCurve[decayCurve.length - 1];

  const ret10 = clamp(at10s?.alphaRetentionPct ?? 0, 0, 100);
  const ret30 = clamp(at30s?.alphaRetentionPct ?? 0, 0, 100);
  const latencyScore = Math.round(
    clamp(((0.6 * ret10 + 0.4 * ret30) / 100) * 35, 0, 35)
  );

  // Liquidity depth (0-18) + thin pool avoidance (0-12) = 0-30
  const depthLog = Math.log10(Math.max(avgPoolLiquidityUsd, 1000));
  const depthPts = clamp(((depthLog - 3.5) / (6.0 - 3.5)) * 18, 0, 18);
  const thinPts = clamp((1 - thinPoolTradePct / 100) * 12, 0, 12);
  const liquidityScore = Math.round(depthPts + thinPts);

  // Hold duration (0-20): log-scaled from 0.5 min to 240 min
  const holdDurationScore = Math.round(
    clamp(
      (Math.log10(Math.max(medianHoldMinutes, 0.5) + 1) / Math.log10(241)) * 20,
      0,
      20
    )
  );

  // Consistency (0-15): win rate (0-8) + round-trip sample (0-4) + positive follower PnL (0-3)
  const winPts = clamp((winRatePct / 70) * 8, 0, 8);
  const samplePts = clamp((Math.min(matchedRoundTrips, 12) / 12) * 4, 0, 4);
  const expectancyPts =
    krillRealizedPnlUsd > 0 ? 3 : whaleRealizedPnlUsd > 0 ? 1 : 0;
  const consistencyScore = Math.round(clamp(winPts + samplePts + expectancyPts, 0, 15));

  const score = clamp(
    latencyScore + liquidityScore + holdDurationScore + consistencyScore,
    0,
    100
  );

  let verdict: CopyabilityVerdict = 'TOXIC_TRAP';
  if (score >= 65) {
    verdict = 'COPYABLE';
  } else if (score >= 40) {
    verdict = 'CAUTION';
  }

  return {
    score,
    latencyScore,
    liquidityScore,
    holdDurationScore,
    consistencyScore,
    medianHoldMinutes: round2(medianHoldMinutes),
    thinPoolTradePct: round2(thinPoolTradePct),
    verdict,
  };
}

export function buildWalletAudit(input: QuantAuditInput): WalletAuditResponse {
  const latencySec = clamp(Math.round(input.latencySec || 10), 0, 300);
  const clipSizeUsd = clamp(Math.round(input.clipSizeUsd || 100), 10, 250_000);

  // Sort oldest -> newest for chronological FIFO accounting
  const sortedTrades = [...input.rawTrades]
    .filter((t) => !t.isAnomalous)
    .sort((a, b) => a.timestamp - b.timestamp || a.blockNumber - b.blockNumber);

  const primaryRun = runSimulationAtLatency(
    sortedTrades,
    input.poolsMap,
    input.tokensMap,
    input.ohlcvByPool,
    latencySec,
    clipSizeUsd,
    input.shield
  );

  // Build canonical latency decay curve across [0, 3, 10, 30, 60, 180]s
  const decayCurve: DecayPoint[] = DECAY_LATENCIES_SEC.map((sec) => {
    const run =
      sec === latencySec
        ? primaryRun
        : runSimulationAtLatency(
            sortedTrades,
            input.poolsMap,
            input.tokensMap,
            input.ohlcvByPool,
            sec,
            clipSizeUsd,
            input.shield
          );

    const { alphaRetentionPct } = computeRetentionAndDecay(
      run.whaleRealizedPnlUsd,
      run.krillRealizedPnlUsd,
      run.totalDeployedUsd
    );

    return {
      latencySec: sec,
      whalePnlUsd: run.whaleRealizedPnlUsd,
      krillPnlUsd: run.krillRealizedPnlUsd,
      krillRoiPct: run.krillRoiPct,
      alphaRetentionPct,
      avgSlippageBps: run.avgSlippageBps,
    };
  });

  // Liquidity statistics
  const knownLiquidities = primaryRun.trades
    .map((t) => t.poolLiquidityUsd)
    .filter((liq) => liq > 0);
  const avgPoolLiquidityUsd =
    knownLiquidities.length > 0
      ? knownLiquidities.reduce((acc, v) => acc + v, 0) / knownLiquidities.length
      : 0;

  const thinPoolCount = primaryRun.trades.filter(
    (t) => t.poolLiquidityUsd <= 0 || t.poolLiquidityUsd < THIN_POOL_THRESHOLD_USD
  ).length;
  const thinPoolTradePct =
    primaryRun.trades.length > 0
      ? (thinPoolCount / primaryRun.trades.length) * 100
      : 0;

  const medianHoldMinutes =
    primaryRun.holdDurationsMin.length > 0
      ? median(primaryRun.holdDurationsMin)
      : 0;

  const winRatePct =
    primaryRun.matchedRoundTrips > 0
      ? round2((primaryRun.winningRoundTrips / primaryRun.matchedRoundTrips) * 100)
      : 0;

  const { alphaDecayPct } = computeRetentionAndDecay(
    primaryRun.whaleRealizedPnlUsd,
    primaryRun.krillRealizedPnlUsd,
    primaryRun.totalDeployedUsd
  );

  const breakdown: CopyabilityBreakdown =
    primaryRun.trades.length === 0
      ? {
          score: 0,
          latencyScore: 0,
          liquidityScore: 0,
          holdDurationScore: 0,
          consistencyScore: 0,
          medianHoldMinutes: 0,
          thinPoolTradePct: 0,
          verdict: 'CAUTION',
        }
      : computeCopyabilityBreakdown({
          decayCurve,
          avgPoolLiquidityUsd,
          thinPoolTradePct,
          medianHoldMinutes,
          winRatePct,
          matchedRoundTrips: primaryRun.matchedRoundTrips,
          whaleRealizedPnlUsd: primaryRun.whaleRealizedPnlUsd,
          krillRealizedPnlUsd: primaryRun.krillRealizedPnlUsd,
        });

  const warnings: string[] = [];
  if (primaryRun.usedMarkToMarket) {
    warnings.push(
      'This wallet has no closed trades in its last 100 swaps, so profit is estimated using current CoinGecko prices.'
    );
  }
  const anomalousSkipped = input.rawTrades.length - sortedTrades.length;
  if (anomalousSkipped > 0) {
    warnings.push(
      `Skipped ${anomalousSkipped} unusual swap${anomalousSkipped === 1 ? '' : 's'} flagged by CoinGecko.`
    );
  }
  if (knownLiquidities.length < primaryRun.trades.length) {
    warnings.push(
      'Some older pools no longer report their size, so we assumed a small $25k pool to estimate price impact.'
    );
  }

  const summary: AuditSummary = {
    totalTrades: primaryRun.trades.length,
    buyCount: primaryRun.buyCount,
    matchedRoundTrips: primaryRun.matchedRoundTrips,
    totalDeployedUsd: primaryRun.totalDeployedUsd,
    closedCostBasisUsd: primaryRun.closedCostBasisUsd,
    whaleRealizedPnlUsd: primaryRun.whaleRealizedPnlUsd,
    krillRealizedPnlUsd: primaryRun.krillRealizedPnlUsd,
    whaleRoiPct: primaryRun.whaleRoiPct,
    krillRoiPct: primaryRun.krillRoiPct,
    alphaDecayPct,
    winRatePct,
    avgPoolLiquidityUsd: round2(avgPoolLiquidityUsd),
    latencySec,
    clipSizeUsd,
  };

  return {
    walletAddress: input.walletAddress,
    fetchedAt: new Date().toISOString(),
    summary,
    breakdown,
    decayCurve,
    equitySeries: primaryRun.equitySeries,
    // Return newest trades first for the forensics table UI
    trades: [...primaryRun.trades].reverse(),
    holdings: input.holdings,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}
