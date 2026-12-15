import { NextResponse } from 'next/server';
import { runLiveWalletAudit } from '@/lib/auditRunner';
import { recordWalletAuditSnapshot } from '@/lib/reputation';
import type { KrillShield } from '@/lib/types';

export const maxDuration = 60;

const BASE58_SOLANA_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface AuditRequestBody {
  walletAddress?: string;
  latencySec?: number;
  clipSizeUsd?: number;
  shield?: KrillShield | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as AuditRequestBody | null;
    const walletAddress = body?.walletAddress?.trim() || '';

    if (!BASE58_SOLANA_REGEX.test(walletAddress)) {
      return NextResponse.json(
        { error: 'Please provide a valid Solana wallet address (base58, 32-44 chars).' },
        { status: 400 }
      );
    }

    const latencySec =
      typeof body?.latencySec === 'number' && Number.isFinite(body.latencySec)
        ? body.latencySec
        : 10;
    const clipSizeUsd =
      typeof body?.clipSizeUsd === 'number' && Number.isFinite(body.clipSizeUsd)
        ? body.clipSizeUsd
        : 100;

    const audit = await runLiveWalletAudit({
      walletAddress,
      latencySec,
      clipSizeUsd,
      shield: body?.shield ?? null,
      includeBalances: true,
    });

    const reputation = await recordWalletAuditSnapshot(audit, 'user_audit').catch(
      (err) => {
        console.warn('[api/audit] reputation sync failed (non-fatal):', err);
        return null;
      }
    );

    return NextResponse.json({
      ...audit,
      reputation,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to audit Solana wallet.';
    console.error('[api/audit] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
