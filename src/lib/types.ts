// Shared TypeScript interfaces across Krill API routes, Quant Engine, and UI

export interface WhaleCandidate {
  address: string;
  tokenSymbol: string;
  tokenAddress: string;
  poolAddress: string;
  poolName: string;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  buyCount: number;
  sellCount: number;
  totalVolumeUsd: number;
  explorerUrl?: string;
  reputation?: WhaleReputation | null;
}

export interface RawWalletTrade {
  txHash: string;
  blockNumber: number;
  timestamp: number; // Unix seconds
  isoTimestamp: string;
  poolAddress: string;
  poolDex: string;
  kind: 'buy' | 'sell';
  fromTokenAddress: string;
  toTokenAddress: string;
  fromTokenAmount: number;
  toTokenAmount: number;
  priceFromUsd: number;
  priceToUsd: number;
  volumeUsd: number;
  isAnomalous: boolean;
}

export interface PoolSnapshot {
  address: string;
  name: string;
  reserveUsd: number;
  baseTokenAddress: string;
  quoteTokenAddress: string;
  baseTokenPriceUsd: number;
  quoteTokenPriceUsd: number;
  fdvUsd: number | null;
  volume24hUsd: number;
  poolCreatedAt: string | null;
  dexId: string;
}

export interface OhlcvCandle {
  timestamp: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface HoldingPosition {
  tokenAddress: string;
  symbol: string;
  name: string;
  balance: number;
  decimals: number;
  valueUsd: number;
  priceUsd: number;
  totalReserveUsd?: number | null;
  logoUrl?: string | null;
}

export interface SimulatedTrade {
  txHash: string;
  timestamp: number; // Unix seconds
  isoTimestamp: string;
  kind: 'buy' | 'sell';
  tokenAddress: string;
  tokenSymbol: string;
  poolAddress: string;
  poolDex: string;
  poolLiquidityUsd: number;
  whalePriceUsd: number;
  whaleVolumeUsd: number;
  krillFillPriceUsd: number;
  latencyDriftBps: number;
  slippageBps: number;
  totalDragBps: number;
  whalePnlUsd: number;
  krillPnlUsd: number;
  blockedByShield?: boolean;
}

export interface DecayPoint {
  latencySec: number;
  whalePnlUsd: number;
  krillPnlUsd: number;
  krillRoiPct: number;
  alphaRetentionPct: number;
  avgSlippageBps: number;
}

export interface EquityPoint {
  timestamp: number;
  label: string;
  whaleCumPnl: number;
  krillCumPnl: number;
}

export type CopyabilityVerdict = 'COPYABLE' | 'CAUTION' | 'TOXIC_TRAP';

export interface CopyabilityBreakdown {
  score: number; // 0-100
  latencyScore: number; // 0-35
  liquidityScore: number; // 0-30
  holdDurationScore: number; // 0-20
  consistencyScore: number; // 0-15
  medianHoldMinutes: number;
  thinPoolTradePct: number; // % of trades in pools < $100k reserve
  verdict: CopyabilityVerdict;
}

export interface AuditSummary {
  totalTrades: number;
  buyCount: number;
  matchedRoundTrips: number;
  totalDeployedUsd: number;
  closedCostBasisUsd: number;
  whaleRealizedPnlUsd: number;
  krillRealizedPnlUsd: number;
  whaleRoiPct: number;
  krillRoiPct: number;
  alphaDecayPct: number;
  winRatePct: number;
  avgPoolLiquidityUsd: number;
  latencySec: number;
  clipSizeUsd: number;
}

export interface WalletAuditResponse {
  walletAddress: string;
  fetchedAt: string;
  summary: AuditSummary;
  breakdown: CopyabilityBreakdown;
  decayCurve: DecayPoint[];
  equitySeries: EquityPoint[];
  trades: SimulatedTrade[];
  holdings: HoldingPosition[];
  reputation?: WhaleReputation | null;
  warnings?: string[];
}

export type ReputationConfidenceTier = 'UNPROVEN' | 'PROVISIONAL' | 'ESTABLISHED';

export interface ReputationSnapshot {
  id: number;
  copyabilityScore: number;
  verdict: CopyabilityVerdict;
  alphaDecayPct: number;
  medianHoldMin: number;
  thinPoolPct: number;
  avgLiquidityUsd: number;
  whalePnlUsd: number;
  krillPnlUsd: number;
  totalTrades: number;
  tradeSpanHours: number;
  source: 'user_audit' | 'daily_cron';
  auditedAt: string;
}

export interface WhaleReputation {
  walletAddress: string;
  reputationScore: number; // 0-100 rolling score
  confidenceTier: ReputationConfidenceTier;
  latestCopyabilityScore: number;
  latestVerdict: CopyabilityVerdict;
  latestArchetype: WhaleArchetype | null;
  latestAlphaDecayPct: number;
  latestMedianHoldMin: number;
  latestThinPoolPct: number;
  latestAvgLiquidityUsd: number;
  latestWhalePnlUsd: number;
  latestKrillPnlUsd: number;
  latestTradeSpanHours: number;
  primaryTokenSymbol: string | null;
  auditCount: number;
  dailyCronCount: number;
  toxicFlagCount: number;
  firstSeenAt: string;
  lastAuditedAt: string;
  history?: ReputationSnapshot[];
}

export interface ReputationLeaderboardResponse {
  whales: WhaleReputation[];
  stats: {
    totalTracked: number;
    copyableCount: number;
    cautionCount: number;
    toxicCount: number;
    lastUpdatedAt: string | null;
  };
  configured: boolean;
  fetchedAt: string;
}

export type WhaleArchetype =
  | 'SNIPER_SHARK'
  | 'MOMENTUM_ORCA'
  | 'EXIT_LIQUIDITY_BAIT'
  | 'DEEP_WATER_WHALE';

export interface KrillShield {
  maxLatencySec: number;
  minPoolLiquidityUsd: number;
  maxClipUsd: number;
  maxSlippageBps: number;
  skipThinPools: boolean;
  rationale: string;
}

export interface AutopsyResponse {
  archetype: WhaleArchetype;
  headline: string;
  verdict: string;
  keyFindings: string[];
  reasoning?: string;
  krillShield: KrillShield;
  modelUsed: string;
}

export interface AutopsyQuestionRequest {
  audit: WalletAuditResponse;
  autopsy?: AutopsyResponse | null;
  question: string;
}

export interface AutopsyQuestionResponse {
  answer: string;
  modelUsed: string;
}

export type SwapInputAsset = 'USDC' | 'SOL';

export interface WalletBalancesResponse {
  address: string;
  solBalance: number;
  usdcBalance: number;
  solPriceUsd: number;
  fetchedAt: string;
}

export interface JupiterQuoteSummary {
  inputAsset: SwapInputAsset;
  inputMint: string;
  outputMint: string;
  inAmountRaw: string;
  outAmountRaw: string;
  inputAmountUi: number;
  outputAmountUi: number | null;
  outputDecimals: number | null;
  solPriceUsd?: number;
  priceImpactPct: number; // e.g., 0.42 means 0.42%
  priceImpactBps: number;
  slippageBps: number;
  routeSteps: number;
  routeLabels: string[];
  swapUrl: string;
}

export interface JupiterGuardRequest {
  outputMint: string;
  inputMint?: string; // defaults to USDC or SOL based on inputAsset
  inputAsset?: SwapInputAsset;
  outputDecimals?: number | null;
  clipSizeUsd: number;
  slippageBps?: number;
  shield?: KrillShield | null;
  poolLiquidityUsd?: number;
}

export interface JupiterGuardResponse {
  quote: JupiterQuoteSummary;
  rawQuote?: unknown;
  clipSizeUsd: number;
  passesShield: boolean;
  violations: string[];
  fetchedAt: string;
}

export interface JupiterSwapRequest {
  quoteResponse: unknown;
  userPublicKey: string;
}

export interface JupiterSwapResponse {
  swapTransaction: string;
  lastValidBlockHeight: number;
  prioritizationFeeLamports?: number;
}

export interface ExecutionReceipt {
  id: string;
  timestamp: string;
  mode: 'PAPER' | 'LIVE';
  inputAsset: SwapInputAsset;
  inputAmountUi: number;
  clipSizeUsd: number;
  outputMint: string;
  outputSymbol: string;
  outputAmountUi: number | null;
  priceImpactPct: number;
  slippageBps: number;
  routeLabels: string[];
  shieldStatus: 'PASSED' | 'OVERRIDDEN' | 'NO_SHIELD';
  txSignature?: string;
}
