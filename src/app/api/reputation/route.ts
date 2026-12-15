import { connection, NextResponse } from 'next/server';
import {
  getReputationLeaderboard,
  getWalletReputation,
} from '@/lib/reputation';

export const maxDuration = 30;

export async function GET(request: Request) {
  await connection();
  try {
    const { searchParams } = new URL(request.url);
    const wallet = searchParams.get('wallet')?.trim();

    if (wallet) {
      const reputation = await getWalletReputation(wallet, true);
      return NextResponse.json({
        walletAddress: wallet,
        reputation,
        fetchedAt: new Date().toISOString(),
      });
    }

    const limitParam = Number(searchParams.get('limit') || '30');
    const limit = Number.isFinite(limitParam) ? limitParam : 30;
    const leaderboard = await getReputationLeaderboard(limit);
    return NextResponse.json(leaderboard);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load whale reputation data.';
    console.error('[api/reputation] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
