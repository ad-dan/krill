import type {
  HoldingPosition,
  OhlcvCandle,
  PoolSnapshot,
  RawWalletTrade,
  WhaleCandidate,
} from './types';

const COINGECKO_BASE_URL = (
  process.env.COINGECKO_BASE_URL || 'https://pro-api.coingecko.com/api/v3'
).replace(/\/$/, '');

const CACHE_TTL = {
  trending: 2 * 60 * 1000, // 2 min
  traders: 2 * 60 * 1000, // 2 min
  pools: 2 * 60 * 1000, // 2 min
  tokens: 5 * 60 * 1000, // 5 min
  ohlcv: 5 * 60 * 1000, // 5 min
  balances: 60 * 1000, // 1 min
  trades: 60 * 1000, // 1 min
} as const;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T, ttlMs: number): T {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function stripSolanaPrefix(id: string | undefined | null): string {
  if (!id) return '';
  return id.startsWith('solana_') ? id.slice('solana_'.length) : id;
}

async function cgFetch<T>(path: string, ttlMs?: number): Promise<T> {
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) {
    throw new Error('COINGECKO_API_KEY is not configured in environment.');
  }

  if (ttlMs) {
    const cached = getCached<T>(path);
    if (cached !== null) return cached;
  }

  const url = `${COINGECKO_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const isPro = COINGECKO_BASE_URL.includes('pro-api.coingecko.com');
  const headers: Record<string, string> = {
    accept: 'application/json',
    [isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: apiKey,
  };

  const res = await fetch(url, {
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `CoinGecko API ${res.status} on ${path}: ${body.slice(0, 220)}`
    );
  }

  const json = (await res.json()) as T;
  if (ttlMs) {
    setCached(path, json, ttlMs);
  }
  return json;
}

interface RawPoolItem {
  id?: string;
  attributes?: {
    address?: string;
    name?: string;
    reserve_in_usd?: string | number;
    base_token_price_usd?: string | number;
    quote_token_price_usd?: string | number;
    fdv_usd?: string | number | null;
    pool_created_at?: string | null;
    volume_usd?: { h24?: string | number };
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
}

function normalizePool(item: RawPoolItem): PoolSnapshot {
  const attrs = item.attributes || {};
  return {
    address: attrs.address || stripSolanaPrefix(item.id),
    name: attrs.name || 'Unknown Pool',
    reserveUsd: toNum(attrs.reserve_in_usd),
    baseTokenAddress: stripSolanaPrefix(item.relationships?.base_token?.data?.id),
    quoteTokenAddress: stripSolanaPrefix(
      item.relationships?.quote_token?.data?.id
    ),
    baseTokenPriceUsd: toNum(attrs.base_token_price_usd),
    quoteTokenPriceUsd: toNum(attrs.quote_token_price_usd),
    fdvUsd: attrs.fdv_usd != null ? toNum(attrs.fdv_usd) : null,
    volume24hUsd: toNum(attrs.volume_usd?.h24),
    poolCreatedAt: attrs.pool_created_at ?? null,
    dexId: item.relationships?.dex?.data?.id || 'solana-dex',
  };
}

export async function getTrendingSolanaPools(page = 1): Promise<PoolSnapshot[]> {
  const res = await cgFetch<{ data?: RawPoolItem[] }>(
    `/onchain/networks/solana/trending_pools?page=${page}`,
    CACHE_TTL.trending
  );
  return (res.data || []).map(normalizePool);
}

interface RawTopTrader {
  address?: string;
  realized_pnl_usd?: string | number;
  unrealized_pnl_usd?: string | number;
  total_buy_count?: number;
  total_sell_count?: number;
  total_buy_usd?: string | number;
  total_sell_usd?: string | number;
  explorer_url?: string;
}

export async function getTokenTopTraders(
  tokenAddress: string,
  poolAddress: string,
  poolName: string,
  tradersLimit = 5
): Promise<WhaleCandidate[]> {
  const res = await cgFetch<{
    data?: { attributes?: { traders?: RawTopTrader[] } };
  }>(
    `/onchain/networks/solana/tokens/${encodeURIComponent(tokenAddress)}/top_traders?traders=${tradersLimit}`,
    CACHE_TTL.traders
  );

  const tokenSymbol = poolName.split('/')[0]?.trim() || tokenAddress.slice(0, 6);
  const traders = res.data?.attributes?.traders || [];

  return traders
    .filter((t): t is RawTopTrader & { address: string } => Boolean(t.address))
    .map((t) => ({
      address: t.address,
      tokenSymbol,
      tokenAddress,
      poolAddress,
      poolName,
      realizedPnlUsd: toNum(t.realized_pnl_usd),
      unrealizedPnlUsd: toNum(t.unrealized_pnl_usd),
      buyCount: toNum(t.total_buy_count),
      sellCount: toNum(t.total_sell_count),
      totalVolumeUsd: toNum(t.total_buy_usd) + toNum(t.total_sell_usd),
      explorerUrl: t.explorer_url,
    }));
}

interface RawTradeItem {
  attributes?: {
    tx_hash?: string;
    block_number?: number;
    block_timestamp?: string;
    pool_address?: string;
    pool_dex?: string;
    kind?: string;
    from_token_address?: string;
    to_token_address?: string;
    from_token_amount?: string | number;
    to_token_amount?: string | number;
    price_from_in_usd?: string | number;
    price_to_in_usd?: string | number;
    volume_in_usd?: string | number;
    is_anomalous?: boolean;
  };
}

export async function getWalletTrades(
  walletAddress: string
): Promise<RawWalletTrade[]> {
  const res = await cgFetch<{ data?: RawTradeItem[] }>(
    `/onchain/networks/solana/wallets/${encodeURIComponent(walletAddress)}/trades`,
    CACHE_TTL.trades
  );

  return (res.data || [])
    .map((item): RawWalletTrade | null => {
      const a = item.attributes;
      if (!a || !a.block_timestamp || !a.pool_address) return null;
      const ms = Date.parse(a.block_timestamp);
      if (!Number.isFinite(ms)) return null;
      return {
        txHash: a.tx_hash || '',
        blockNumber: toNum(a.block_number),
        timestamp: Math.floor(ms / 1000),
        isoTimestamp: a.block_timestamp,
        poolAddress: a.pool_address,
        poolDex: a.pool_dex || 'solana-dex',
        kind: a.kind === 'sell' ? 'sell' : 'buy',
        fromTokenAddress: a.from_token_address || '',
        toTokenAddress: a.to_token_address || '',
        fromTokenAmount: toNum(a.from_token_amount),
        toTokenAmount: toNum(a.to_token_amount),
        priceFromUsd: toNum(a.price_from_in_usd),
        priceToUsd: toNum(a.price_to_in_usd),
        volumeUsd: toNum(a.volume_in_usd),
        isAnomalous: Boolean(a.is_anomalous),
      };
    })
    .filter((t): t is RawWalletTrade => t !== null);
}

interface RawBalanceItem {
  network?: string;
  address?: string;
  token_type?: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  balance_raw?: string;
  balance?: string | number | null;
  price_usd?: string | number | null;
  value_usd?: string | number | null;
  total_reserve_in_usd?: string | number | null;
  image_url?: string | null;
}

const NATIVE_SOL_SYSTEM = '11111111111111111111111111111111';
export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';

export async function getWalletBalances(
  walletAddress: string
): Promise<HoldingPosition[]> {
  const res = await cgFetch<{
    data?: { attributes?: { balances?: RawBalanceItem[] } };
  }>(
    `/onchain/wallets/${encodeURIComponent(walletAddress)}/balances?networks=solana`,
    CACHE_TTL.balances
  );

  const rawList = res.data?.attributes?.balances || [];
  return rawList
    .map((b): HoldingPosition | null => {
      const decimals = toNum(b.decimals, 9);
      let balance = toNum(b.balance, -1);
      if (balance < 0 && b.balance_raw) {
        balance = toNum(b.balance_raw) / Math.pow(10, decimals);
      }
      if (balance <= 0) return null;

      const rawAddress = b.address || '';
      const tokenAddress =
        rawAddress === NATIVE_SOL_SYSTEM || b.token_type === 'native'
          ? WRAPPED_SOL_MINT
          : rawAddress;

      const priceUsd = toNum(b.price_usd);
      const valueUsd =
        b.value_usd != null ? toNum(b.value_usd) : balance * priceUsd;

      return {
        tokenAddress,
        symbol: b.symbol || tokenAddress.slice(0, 6),
        name: b.name || b.symbol || 'Unknown Token',
        balance,
        decimals,
        priceUsd,
        valueUsd,
        totalReserveUsd:
          b.total_reserve_in_usd != null ? toNum(b.total_reserve_in_usd) : null,
        logoUrl: b.image_url ?? null,
      };
    })
    .filter((h): h is HoldingPosition => h !== null && h.valueUsd > 0.01)
    .sort((a, b) => b.valueUsd - a.valueUsd);
}

export async function getPoolsMulti(
  poolAddresses: string[]
): Promise<Map<string, PoolSnapshot>> {
  const unique = Array.from(new Set(poolAddresses.filter(Boolean)));
  const result = new Map<string, PoolSnapshot>();
  if (unique.length === 0) return result;

  // CoinGecko /pools/multi supports up to 30 addresses per call
  const chunkSize = 30;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const joined = chunk.map(encodeURIComponent).join(',');
    try {
      const res = await cgFetch<{ data?: RawPoolItem[] }>(
        `/onchain/networks/solana/pools/multi/${joined}`,
        CACHE_TTL.pools
      );
      for (const item of res.data || []) {
        const snap = normalizePool(item);
        result.set(snap.address, snap);
      }
    } catch {
      // Non-fatal: individual chunks may fail if a dead/invalid pool address is included
    }
  }

  return result;
}

export async function getTokensMulti(
  tokenAddresses: string[]
): Promise<Map<string, { symbol: string; name: string; priceUsd: number }>> {
  const unique = Array.from(new Set(tokenAddresses.filter(Boolean)));
  const result = new Map<string, { symbol: string; name: string; priceUsd: number }>();
  if (unique.length === 0) return result;

  const chunkSize = 30;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const joined = chunk.map(encodeURIComponent).join(',');
    try {
      const res = await cgFetch<{
        data?: Array<{
          attributes?: {
            address?: string;
            symbol?: string;
            name?: string;
            price_usd?: string | number;
          };
        }>;
      }>(
        `/onchain/networks/solana/tokens/multi/${joined}`,
        CACHE_TTL.tokens
      );
      for (const item of res.data || []) {
        const a = item.attributes;
        if (!a?.address) continue;
        result.set(a.address, {
          symbol: a.symbol || a.address.slice(0, 6),
          name: a.name || a.symbol || 'Unknown',
          priceUsd: toNum(a.price_usd),
        });
      }
    } catch {
      // Non-fatal fallback
    }
  }

  return result;
}

export async function getPoolMinuteOhlcv(
  poolAddress: string,
  limit = 100,
  beforeTimestamp?: number
): Promise<OhlcvCandle[]> {
  const params = new URLSearchParams({
    aggregate: '1',
    limit: String(Math.min(Math.max(limit, 1), 1000)),
  });
  if (beforeTimestamp) {
    params.set('before_timestamp', String(Math.floor(beforeTimestamp)));
  }

  const res = await cgFetch<{
    data?: {
      attributes?: {
        ohlcv_list?: Array<[number, number, number, number, number, number]>;
      };
    };
  }>(
    `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/minute?${params.toString()}`,
    CACHE_TTL.ohlcv
  );

  const list = res.data?.attributes?.ohlcv_list || [];
  return list
    .map(([timestamp, open, high, low, close, volume]) => ({
      timestamp: toNum(timestamp),
      open: toNum(open),
      high: toNum(high),
      low: toNum(low),
      close: toNum(close),
      volume: toNum(volume),
    }))
    .filter((c) => c.timestamp > 0 && c.close > 0)
    .sort((a, b) => a.timestamp - b.timestamp);
}
