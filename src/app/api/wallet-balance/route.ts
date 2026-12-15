import { NextRequest, NextResponse } from 'next/server';
import { getLiveSolPriceUsd, getWalletSolAndUsdcBalances } from '@/lib/solana';

const BASE58_SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get('address')?.trim() || '';

  if (!BASE58_SOLANA_REGEX.test(address)) {
    return NextResponse.json(
      { error: 'Valid Solana wallet address is required.' },
      { status: 400 }
    );
  }

  try {
    const [balances, solPriceUsd] = await Promise.all([
      getWalletSolAndUsdcBalances(address),
      getLiveSolPriceUsd().catch(() => 0),
    ]);

    return NextResponse.json({
      address,
      solBalance: balances.solBalance,
      usdcBalance: balances.usdcBalance,
      solPriceUsd,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to fetch Solana balances.';
    console.error('[api/wallet-balance] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
