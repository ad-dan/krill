import { getLiveSolPriceUsd, getTokenMintDecimals } from './solana';
import type {
  JupiterGuardRequest,
  JupiterGuardResponse,
  JupiterQuoteSummary,
  JupiterSwapRequest,
  JupiterSwapResponse,
  SwapInputAsset,
} from './types';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const SOL_MINT = 'So11111111111111111111111111111111111111112';

const JUPITER_QUOTE_URL = 'https://api.jup.ag/swap/v1/quote';
const JUPITER_SWAP_URL = 'https://api.jup.ag/swap/v1/swap';

interface RawJupiterQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  priceImpactPct?: string | number;
  slippageBps?: number;
  routePlan?: Array<{
    swapInfo?: {
      label?: string;
    };
  }>;
  [key: string]: unknown;
}

export function buildJupiterSwapUrl(
  inputMint: string,
  outputMint: string
): string {
  return `https://jup.ag/swap/${encodeURIComponent(inputMint)}-${encodeURIComponent(outputMint)}`;
}

function buildJupiterHeaders(withJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    accept: 'application/json',
  };
  if (withJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (process.env.JUPITER_API_KEY) {
    headers['x-api-key'] = process.env.JUPITER_API_KEY;
  }
  return headers;
}

export async function getJupiterQuote(params: {
  inputAsset: SwapInputAsset;
  inputMint: string;
  outputMint: string;
  amountRaw: string;
  inputAmountUi: number;
  outputDecimals: number | null;
  solPriceUsd?: number;
  slippageBps?: number;
}): Promise<{ summary: JupiterQuoteSummary; raw: RawJupiterQuote }> {
  const { inputAsset, inputMint, outputMint } = params;
  const slippageBps = Math.max(10, Math.min(params.slippageBps ?? 100, 5000));

  if (inputMint === outputMint) {
    throw new Error(
      `Input (${inputAsset}) and output mint cannot be identical.`
    );
  }

  const query = new URLSearchParams({
    inputMint,
    outputMint,
    amount: params.amountRaw,
    slippageBps: String(slippageBps),
  });

  const res = await fetch(`${JUPITER_QUOTE_URL}?${query.toString()}`, {
    headers: buildJupiterHeaders(false),
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Jupiter Quote API ${res.status}: ${body.slice(0, 220)}`
    );
  }

  const raw = (await res.json()) as RawJupiterQuote;
  const priceImpactRatio = Number(raw.priceImpactPct ?? 0);
  const safeRatio = Number.isFinite(priceImpactRatio)
    ? Math.abs(priceImpactRatio)
    : 0;
  // Jupiter returns priceImpactPct as a decimal fraction (e.g. "0.0042" = 0.42%)
  const priceImpactPct = Number((safeRatio * 100).toFixed(4));
  const priceImpactBps = Math.round(safeRatio * 10000);

  const routeLabels = (raw.routePlan || [])
    .map((step) => step.swapInfo?.label)
    .filter((label): label is string => Boolean(label));

  const outRawNum = Number(raw.outAmount || '0');
  const outputAmountUi =
    params.outputDecimals !== null &&
    Number.isFinite(outRawNum) &&
    outRawNum >= 0
      ? outRawNum / Math.pow(10, params.outputDecimals)
      : null;

  return {
    raw,
    summary: {
      inputAsset,
      inputMint: raw.inputMint || inputMint,
      outputMint: raw.outputMint || outputMint,
      inAmountRaw: raw.inAmount || params.amountRaw,
      outAmountRaw: raw.outAmount || '0',
      inputAmountUi: params.inputAmountUi,
      outputAmountUi,
      outputDecimals: params.outputDecimals,
      solPriceUsd: params.solPriceUsd,
      priceImpactPct,
      priceImpactBps,
      slippageBps: raw.slippageBps ?? slippageBps,
      routeSteps: raw.routePlan?.length ?? 1,
      routeLabels: Array.from(new Set(routeLabels)),
      swapUrl: buildJupiterSwapUrl(inputMint, outputMint),
    },
  };
}

export async function evaluateJupiterGuard(
  req: JupiterGuardRequest
): Promise<JupiterGuardResponse> {
  const inputAsset: SwapInputAsset =
    req.inputAsset === 'SOL' || req.inputMint === SOL_MINT ? 'SOL' : 'USDC';
  const inputMint = inputAsset === 'SOL' ? SOL_MINT : USDC_MINT;
  const clipSizeUsd = Math.max(5, Math.min(req.clipSizeUsd || 100, 1_000_000));

  let solPriceUsd: number | undefined;
  let inputAmountUi: number;
  let amountRaw: string;

  if (inputAsset === 'SOL') {
    solPriceUsd = await getLiveSolPriceUsd();
    inputAmountUi = Number((clipSizeUsd / solPriceUsd).toFixed(6));
    amountRaw = String(Math.max(10_000, Math.round(inputAmountUi * 1e9)));
  } else {
    inputAmountUi = Number(clipSizeUsd.toFixed(2));
    amountRaw = String(Math.round(clipSizeUsd * 1_000_000));
  }

  const outputDecimals =
    typeof req.outputDecimals === 'number' &&
    Number.isInteger(req.outputDecimals) &&
    req.outputDecimals >= 0
      ? req.outputDecimals
      : await getTokenMintDecimals(req.outputMint);

  const { summary: quote, raw: rawQuote } = await getJupiterQuote({
    inputAsset,
    inputMint,
    outputMint: req.outputMint,
    amountRaw,
    inputAmountUi,
    outputDecimals,
    solPriceUsd,
    slippageBps: req.slippageBps ?? req.shield?.maxSlippageBps ?? 150,
  });

  const violations: string[] = [];
  const shield = req.shield;

  if (shield) {
    if (clipSizeUsd > shield.maxClipUsd) {
      violations.push(
        `Trade amount ($${clipSizeUsd.toLocaleString()}) exceeds Krill Shield cap ($${shield.maxClipUsd.toLocaleString()} / trade).`
      );
    }
    if (quote.priceImpactBps > shield.maxSlippageBps) {
      violations.push(
        `Live Jupiter price impact (${quote.priceImpactBps} bps) exceeds Krill Shield max (${shield.maxSlippageBps} bps).`
      );
    }
    if (
      req.poolLiquidityUsd != null &&
      req.poolLiquidityUsd > 0 &&
      req.poolLiquidityUsd < shield.minPoolLiquidityUsd
    ) {
      violations.push(
        `Pool liquidity ($${Math.round(req.poolLiquidityUsd).toLocaleString()}) is below Krill Shield floor ($${shield.minPoolLiquidityUsd.toLocaleString()}).`
      );
    }
  } else if (quote.priceImpactBps > 200) {
    violations.push(
      `High live Jupiter price impact (${quote.priceImpactPct.toFixed(2)}%). Consider reducing trade amount.`
    );
  }

  return {
    quote,
    rawQuote,
    clipSizeUsd,
    passesShield: violations.length === 0,
    violations,
    fetchedAt: new Date().toISOString(),
  };
}

export async function buildJupiterSwapTransaction(
  req: JupiterSwapRequest
): Promise<JupiterSwapResponse> {
  const res = await fetch(JUPITER_SWAP_URL, {
    method: 'POST',
    headers: buildJupiterHeaders(true),
    body: JSON.stringify({
      quoteResponse: req.quoteResponse,
      userPublicKey: req.userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Jupiter Swap API ${res.status}: ${body.slice(0, 240)}`);
  }

  const data = (await res.json()) as {
    swapTransaction?: string;
    lastValidBlockHeight?: number;
    prioritizationFeeLamports?: number;
  };

  if (!data.swapTransaction) {
    throw new Error('Jupiter Swap API returned an empty swapTransaction.');
  }

  return {
    swapTransaction: data.swapTransaction,
    lastValidBlockHeight: data.lastValidBlockHeight ?? 0,
    prioritizationFeeLamports: data.prioritizationFeeLamports,
  };
}
