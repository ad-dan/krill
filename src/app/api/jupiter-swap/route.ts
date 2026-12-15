import { NextResponse } from 'next/server';
import { buildJupiterSwapTransaction } from '@/lib/jupiter';
import type { JupiterSwapRequest } from '@/lib/types';

const BASE58_SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | Partial<JupiterSwapRequest>
      | null;

    const userPublicKey = body?.userPublicKey?.trim() || '';
    if (!BASE58_SOLANA_REGEX.test(userPublicKey)) {
      return NextResponse.json(
        { error: 'Valid Solana userPublicKey is required.' },
        { status: 400 }
      );
    }

    if (!body?.quoteResponse || typeof body.quoteResponse !== 'object') {
      return NextResponse.json(
        { error: 'Missing Jupiter quoteResponse payload.' },
        { status: 400 }
      );
    }

    const swap = await buildJupiterSwapTransaction({
      quoteResponse: body.quoteResponse,
      userPublicKey,
    });

    return NextResponse.json(swap);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Failed to build Jupiter swap transaction.';
    console.error('[api/jupiter-swap] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
