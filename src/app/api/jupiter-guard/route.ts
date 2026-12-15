import { NextResponse } from 'next/server';
import { evaluateJupiterGuard, SOL_MINT, USDC_MINT } from '@/lib/jupiter';
import type { JupiterGuardRequest, SwapInputAsset } from '@/lib/types';

const BASE58_SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | Partial<JupiterGuardRequest>
      | null;

    const outputMint = body?.outputMint?.trim() || '';
    const inputAsset: SwapInputAsset =
      body?.inputAsset === 'SOL' || body?.inputMint === SOL_MINT
        ? 'SOL'
        : 'USDC';
    const inputMint = inputAsset === 'SOL' ? SOL_MINT : USDC_MINT;

    if (!BASE58_SOLANA_REGEX.test(outputMint)) {
      return NextResponse.json(
        { error: 'Valid Solana outputMint address is required.' },
        { status: 400 }
      );
    }

    if (outputMint === inputMint) {
      return NextResponse.json(
        {
          error:
            inputAsset === 'SOL'
              ? 'Cannot swap SOL into SOL — switch input to USDC or pick another token.'
              : 'Cannot swap USDC into USDC — switch input to SOL or pick another token.',
        },
        { status: 400 }
      );
    }

    const clipSizeUsd =
      typeof body?.clipSizeUsd === 'number' && Number.isFinite(body.clipSizeUsd)
        ? body.clipSizeUsd
        : 100;

    const result = await evaluateJupiterGuard({
      outputMint,
      inputMint,
      inputAsset,
      outputDecimals:
        typeof body?.outputDecimals === 'number' ? body.outputDecimals : null,
      clipSizeUsd,
      slippageBps: body?.slippageBps,
      shield: body?.shield ?? null,
      poolLiquidityUsd: body?.poolLiquidityUsd,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to fetch live Jupiter quote.';
    console.error('[api/jupiter-guard] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
