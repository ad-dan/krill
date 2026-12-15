const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';

const DEFAULT_SOLANA_RPC = 'https://api.mainnet-beta.solana.com';
const JUPITER_QUOTE_URL = 'https://api.jup.ag/swap/v1/quote';

const mintDecimalsCache = new Map<string, number>([
  [USDC_MINT, 6],
  [SOL_MINT, 9],
]);

let cachedSolPrice: { value: number; expiresAt: number } | null = null;

function getRpcUrl(): string {
  return (
    process.env.SOLANA_RPC_URL ||
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ||
    DEFAULT_SOLANA_RPC
  );
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(getRpcUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Solana RPC HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    result?: T;
    error?: { message?: string };
  };

  if (json.error) {
    throw new Error(json.error.message || 'Solana RPC error');
  }

  return json.result as T;
}

export async function getWalletSolAndUsdcBalances(address: string): Promise<{
  solBalance: number;
  usdcBalance: number;
}> {
  const [lamportsRes, tokenAccountsRes] = await Promise.all([
    rpcCall<{ value: number }>('getBalance', [
      address,
      { commitment: 'confirmed' },
    ]),
    rpcCall<{
      value: Array<{
        account?: {
          data?: {
            parsed?: {
              info?: {
                tokenAmount?: {
                  uiAmount?: number | null;
                  uiAmountString?: string;
                };
              };
            };
          };
        };
      }>;
    }>('getTokenAccountsByOwner', [
      address,
      { mint: USDC_MINT },
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ]),
  ]);

  const solBalance = Number(((lamportsRes?.value ?? 0) / 1e9).toFixed(6));

  let usdcBalance = 0;
  for (const item of tokenAccountsRes?.value ?? []) {
    const tokenAmount = item.account?.data?.parsed?.info?.tokenAmount;
    const amt =
      typeof tokenAmount?.uiAmount === 'number'
        ? tokenAmount.uiAmount
        : Number(tokenAmount?.uiAmountString ?? 0);
    if (Number.isFinite(amt)) {
      usdcBalance += amt;
    }
  }

  return {
    solBalance,
    usdcBalance: Number(usdcBalance.toFixed(2)),
  };
}

export async function getTokenMintDecimals(
  mint: string
): Promise<number | null> {
  const cached = mintDecimalsCache.get(mint);
  if (typeof cached === 'number') {
    return cached;
  }

  try {
    const result = await rpcCall<{
      value?: {
        data?: {
          parsed?: {
            info?: {
              decimals?: number;
            };
          };
        };
      } | null;
    }>('getAccountInfo', [mint, { encoding: 'jsonParsed' }]);

    const decimals = result?.value?.data?.parsed?.info?.decimals;
    if (typeof decimals === 'number' && Number.isInteger(decimals)) {
      mintDecimalsCache.set(mint, decimals);
      return decimals;
    }
  } catch {
    // Non-fatal: quote still works without human-formatted output decimals
  }

  return null;
}

export async function getLiveSolPriceUsd(): Promise<number> {
  if (cachedSolPrice && cachedSolPrice.expiresAt > Date.now()) {
    return cachedSolPrice.value;
  }

  // Primary: live 1 SOL -> USDC quote via Jupiter Swap v1
  try {
    const query = new URLSearchParams({
      inputMint: SOL_MINT,
      outputMint: USDC_MINT,
      amount: '1000000000', // 1 SOL
      slippageBps: '50',
    });
    const headers: Record<string, string> = { accept: 'application/json' };
    if (process.env.JUPITER_API_KEY) {
      headers['x-api-key'] = process.env.JUPITER_API_KEY;
    }
    const res = await fetch(`${JUPITER_QUOTE_URL}?${query.toString()}`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const data = (await res.json()) as { outAmount?: string };
      const outUsdc = Number(data.outAmount ?? 0) / 1e6;
      if (Number.isFinite(outUsdc) && outUsdc > 1) {
        cachedSolPrice = {
          value: Number(outUsdc.toFixed(2)),
          expiresAt: Date.now() + 60_000,
        };
        return cachedSolPrice.value;
      }
    }
  } catch {
    // Fall through to CoinGecko simple price
  }

  // Fallback: CoinGecko Pro simple price
  try {
    const baseUrl =
      process.env.COINGECKO_BASE_URL || 'https://pro-api.coingecko.com/api/v3';
    const headers: Record<string, string> = { accept: 'application/json' };
    if (process.env.COINGECKO_API_KEY) {
      headers['x-cg-pro-api-key'] = process.env.COINGECKO_API_KEY;
    }
    const res = await fetch(
      `${baseUrl}/simple/price?ids=solana&vs_currencies=usd`,
      { headers, cache: 'no-store', signal: AbortSignal.timeout(6000) }
    );
    if (res.ok) {
      const data = (await res.json()) as { solana?: { usd?: number } };
      const price = Number(data?.solana?.usd ?? 0);
      if (Number.isFinite(price) && price > 1) {
        cachedSolPrice = {
          value: Number(price.toFixed(2)),
          expiresAt: Date.now() + 60_000,
        };
        return cachedSolPrice.value;
      }
    }
  } catch {
    // Throw below if neither live source succeeded
  }

  throw new Error('Unable to fetch live SOL/USD price from Jupiter or CoinGecko.');
}
