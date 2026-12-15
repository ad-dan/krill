import { NextResponse } from 'next/server';
import {
  askWhaleQuestion,
  createWhaleQuestionStream,
  runWhaleAutopsy,
} from '@/lib/deepseek';
import { recordAutopsyArchetype } from '@/lib/reputation';
import type { AutopsyResponse, WalletAuditResponse } from '@/lib/types';

export const maxDuration = 60;

interface AutopsyRequestBody {
  audit?: WalletAuditResponse;
  autopsy?: AutopsyResponse | null;
  question?: string;
  stream?: boolean;
  forceRefresh?: boolean;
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
      const trimmedQuestion = body.question.trim();

      if (body.stream) {
        const sseStream = await createWhaleQuestionStream(
          body.audit,
          body.autopsy,
          trimmedQuestion
        );
        return new Response(sseStream, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          },
        });
      }

      const qa = await askWhaleQuestion(
        body.audit,
        body.autopsy,
        trimmedQuestion
      );
      return NextResponse.json(qa);
    }

    const autopsy = await runWhaleAutopsy(body.audit, {
      forceRefresh: Boolean(body.forceRefresh),
    });
    void recordAutopsyArchetype(body.audit.walletAddress, autopsy.archetype);
    return NextResponse.json(autopsy);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate Whale Autopsy.';
    console.error('[api/autopsy] error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
