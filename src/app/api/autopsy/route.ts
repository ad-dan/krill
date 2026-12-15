import { NextResponse } from 'next/server';
import { askWhaleQuestion, runWhaleAutopsy } from '@/lib/deepseek';
import type { AutopsyResponse, WalletAuditResponse } from '@/lib/types';

export const maxDuration = 60;

interface AutopsyRequestBody {
  audit?: WalletAuditResponse;
  autopsy?: AutopsyResponse | null;
  question?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as AutopsyRequestBody | null;

    if (!body?.audit || !body.audit.walletAddress) {
      return NextResponse.json(
        { error: 'Missing verified wallet audit payload for Whale Autopsy.' },
        { status: 400 }
      );
    }

    if (typeof body.question === 'string' && body.question.trim().length > 0) {
      const qa = await askWhaleQuestion(
        body.audit,
        body.autopsy,
        body.question.trim()
      );
      return NextResponse.json(qa);
    }

    const autopsy = await runWhaleAutopsy(body.audit);
    return NextResponse.json(autopsy);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate Whale Autopsy.';
    console.error('[api/autopsy] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
