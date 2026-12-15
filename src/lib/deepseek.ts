import OpenAI from 'openai';
import type {
  AutopsyQuestionResponse,
  AutopsyResponse,
  KrillShield,
  WalletAuditResponse,
  WhaleArchetype,
} from './types';

const VALID_ARCHETYPES: WhaleArchetype[] = [
  'SNIPER_SHARK',
  'MOMENTUM_ORCA',
  'EXIT_LIQUIDITY_BAIT',
  'DEEP_WATER_WHALE',
];

function getLlmClient(): OpenAI {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured in environment.');
  }
  return new OpenAI({
    apiKey,
    baseURL: process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1',
    defaultHeaders: {
      'HTTP-Referer': 'https://krill.solana.app',
      'X-Title': 'Krill - Solana Copy-Trade Reality Check',
    },
  });
}

function getCandidateModels(): string[] {
  const models = [
    process.env.DEEPSEEK_MODEL,
    process.env.LLM_MODEL,
    'meta/muse-ember-1.1:free',
  ].filter((m): m is string => Boolean(m && m.trim()));
  return Array.from(new Set(models));
}

function buildCompactTelemetry(audit: WalletAuditResponse) {
  return {
    walletAddress: audit.walletAddress,
    summary: audit.summary,
    breakdown: audit.breakdown,
    decayCurve: audit.decayCurve,
    topTradesSample: audit.trades.slice(0, 12).map((t) => ({
      kind: t.kind,
      tokenSymbol: t.tokenSymbol,
      poolDex: t.poolDex,
      poolLiquidityUsd: Math.round(t.poolLiquidityUsd),
      whaleVolumeUsd: Math.round(t.whaleVolumeUsd),
      latencyDriftBps: Math.round(t.latencyDriftBps),
      slippageBps: Math.round(t.slippageBps),
      whalePnlUsd: Number(t.whalePnlUsd.toFixed(2)),
      krillPnlUsd: Number(t.krillPnlUsd.toFixed(2)),
    })),
    topHoldings: audit.holdings.slice(0, 6).map((h) => ({
      symbol: h.symbol,
      valueUsd: Math.round(h.valueUsd),
      totalReserveUsd: h.totalReserveUsd ? Math.round(h.totalReserveUsd) : null,
    })),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function deriveDeterministicFallback(
  audit: WalletAuditResponse,
  modelUsed: string
): AutopsyResponse {
  const { breakdown, summary } = audit;
  let archetype: WhaleArchetype = 'MOMENTUM_ORCA';
  if (breakdown.medianHoldMinutes < 5 && breakdown.thinPoolTradePct > 40) {
    archetype = 'SNIPER_SHARK';
  } else if (breakdown.verdict === 'TOXIC_TRAP') {
    archetype = 'EXIT_LIQUIDITY_BAIT';
  } else if (
    breakdown.score >= 70 &&
    summary.avgPoolLiquidityUsd >= 250_000
  ) {
    archetype = 'DEEP_WATER_WHALE';
  }

  const maxLatencySec =
    breakdown.score >= 70 ? 30 : breakdown.score >= 45 ? 15 : 5;
  const minPoolLiquidityUsd =
    breakdown.thinPoolTradePct > 30 ? 150_000 : 75_000;
  const maxClipUsd = clamp(
    Math.round((summary.avgPoolLiquidityUsd * 0.002) / 25) * 25,
    25,
    500
  );

  return {
    archetype,
    headline: `Copyability ${breakdown.score}/100 — ${breakdown.verdict.replace('_', ' ')}`,
    verdict: `At +${summary.latencySec}s entry delay, Krill retains ${(100 - summary.alphaDecayPct).toFixed(1)}% of whale PnL across ${summary.totalTrades} audited Solana swaps.`,
    keyFindings: [
      `Median hold time is ${breakdown.medianHoldMinutes.toFixed(1)} min with ${breakdown.thinPoolTradePct.toFixed(0)}% of swaps in pools under $100k liquidity.`,
      `Average pool depth is $${Math.round(summary.avgPoolLiquidityUsd).toLocaleString()}, capping safe clip size near $${maxClipUsd.toLocaleString()}.`,
      `Whale realized PnL ($${summary.whaleRealizedPnlUsd.toFixed(0)}) decays to $${summary.krillRealizedPnlUsd.toFixed(0)} for a follower at $${summary.clipSizeUsd} clip size.`,
    ],
    krillShield: {
      maxLatencySec,
      minPoolLiquidityUsd,
      maxClipUsd,
      maxSlippageBps: breakdown.score >= 65 ? 120 : 80,
      skipThinPools: breakdown.thinPoolTradePct > 20,
      rationale:
        'Guardrails derived directly from observed pool depth and latency-decay slope.',
    },
    modelUsed,
  };
}

function normalizeAutopsy(
  parsed: Record<string, unknown>,
  audit: WalletAuditResponse,
  modelUsed: string
): AutopsyResponse {
  const fallback = deriveDeterministicFallback(audit, modelUsed);

  const rawArchetype = String(parsed.archetype || '').toUpperCase() as WhaleArchetype;
  const archetype = VALID_ARCHETYPES.includes(rawArchetype)
    ? rawArchetype
    : fallback.archetype;

  const rawShield = (parsed.krillShield || {}) as Record<string, unknown>;
  const krillShield: KrillShield = {
    maxLatencySec: clamp(
      Number(rawShield.maxLatencySec ?? fallback.krillShield.maxLatencySec) || 15,
      3,
      180
    ),
    minPoolLiquidityUsd: clamp(
      Number(
        rawShield.minPoolLiquidityUsd ??
          fallback.krillShield.minPoolLiquidityUsd
      ) || 100_000,
      10_000,
      5_000_000
    ),
    maxClipUsd: clamp(
      Number(rawShield.maxClipUsd ?? fallback.krillShield.maxClipUsd) || 250,
      25,
      50_000
    ),
    maxSlippageBps: clamp(
      Number(rawShield.maxSlippageBps ?? fallback.krillShield.maxSlippageBps) ||
        100,
      20,
      500
    ),
    skipThinPools:
      typeof rawShield.skipThinPools === 'boolean'
        ? rawShield.skipThinPools
        : fallback.krillShield.skipThinPools,
    rationale:
      typeof rawShield.rationale === 'string' && rawShield.rationale.trim()
        ? rawShield.rationale.trim()
        : fallback.krillShield.rationale,
  };

  const keyFindings = Array.isArray(parsed.keyFindings)
    ? parsed.keyFindings
        .map((x) => String(x).trim())
        .filter(Boolean)
        .slice(0, 5)
    : fallback.keyFindings;

  return {
    archetype,
    headline:
      typeof parsed.headline === 'string' && parsed.headline.trim()
        ? parsed.headline.trim()
        : fallback.headline,
    verdict:
      typeof parsed.verdict === 'string' && parsed.verdict.trim()
        ? parsed.verdict.trim()
        : fallback.verdict,
    keyFindings: keyFindings.length > 0 ? keyFindings : fallback.keyFindings,
    reasoning:
      typeof parsed.reasoning === 'string' && parsed.reasoning.trim()
        ? parsed.reasoning.trim()
        : undefined,
    krillShield,
    modelUsed,
  };
}

export async function runWhaleAutopsy(
  audit: WalletAuditResponse
): Promise<AutopsyResponse> {
  const client = getLlmClient();
  const telemetry = buildCompactTelemetry(audit);

  const systemPrompt = [
    'You are DeepSeek Whale Autopsy ("Big Fat Fish") inside Krill, a Solana copy-trade forensic terminal.',
    'STRICT RULE: Never invent, estimate, or hallucinate any market numbers. Cite ONLY numbers present in the JSON telemetry.',
    'Return ONLY a single valid JSON object matching this schema:',
    '{',
    '  "archetype": "SNIPER_SHARK" | "MOMENTUM_ORCA" | "EXIT_LIQUIDITY_BAIT" | "DEEP_WATER_WHALE",',
    '  "headline": "short punchy 6-12 word verdict",',
    '  "verdict": "2-3 sentence forensic explanation citing exact decay %, hold time, and pool liquidity",',
    '  "keyFindings": ["3 to 4 crisp bullet findings citing exact numbers from telemetry"],',
    '  "reasoning": "concise step-by-step risk reasoning explaining why this archetype and shield were chosen",',
    '  "krillShield": {',
    '    "maxLatencySec": number,',
    '    "minPoolLiquidityUsd": number,',
    '    "maxClipUsd": number,',
    '    "maxSlippageBps": number,',
    '    "skipThinPools": boolean,',
    '    "rationale": "1 sentence explaining the guardrail thresholds"',
    '  }',
    '}',
  ].join('\n');

  let lastError: unknown;
  for (const model of getCandidateModels()) {
    try {
      const completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Analyze this verified Solana wallet audit telemetry and produce the Whale Autopsy JSON:\n${JSON.stringify(telemetry)}`,
          },
        ],
      });

      const content = completion.choices[0]?.message?.content || '';
      const parsed = extractJsonObject(content);
      if (parsed) {
        return normalizeAutopsy(parsed, audit, model);
      }
      return deriveDeterministicFallback(audit, `${model} (fallback-parsed)`);
    } catch (err) {
      lastError = err;
    }
  }

  console.error('LLM autopsy failed across models, using deterministic fallback:', lastError);
  return deriveDeterministicFallback(audit, 'deterministic-fallback');
}

export async function askWhaleQuestion(
  audit: WalletAuditResponse,
  autopsy: AutopsyResponse | null | undefined,
  question: string
): Promise<AutopsyQuestionResponse> {
  const client = getLlmClient();
  const telemetry = buildCompactTelemetry(audit);

  const systemPrompt = [
    'You are the Krill Forensic Copilot (powered by the Big Fat Fish whale intelligence engine).',
    'Answer the user question concisely (3-5 sentences max) using ONLY the verified telemetry JSON below.',
    'Never fabricate numbers. If the telemetry does not contain the answer, say so directly.',
  ].join(' ');

  for (const model of getCandidateModels()) {
    try {
      const completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 450,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Telemetry:\n${JSON.stringify(telemetry)}\n\nPrevious Autopsy:\n${JSON.stringify(autopsy || null)}\n\nQuestion: ${question}`,
          },
        ],
      });

      const answer =
        completion.choices[0]?.message?.content?.trim() ||
        'No response returned from the model.';
      return { answer, modelUsed: model };
    } catch {
      // Try next candidate model
    }
  }

  throw new Error('Unable to reach LLM provider for whale Q&A.');
}
