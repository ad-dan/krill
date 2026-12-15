import OpenAI from 'openai';
import type {
  AutopsyQuestionResponse,
  AutopsyResponse,
  KrillShield,
  SimulatedTrade,
  WalletAuditResponse,
  WhaleArchetype,
} from './types';

const DEFAULT_FREE_MODEL = 'liquid/lfm-3-1.7b:free';
const AUTOPSY_CACHE_TTL_MS = 12 * 60 * 1000; // 12 minutes
const AUTOPSY_CACHE_MAX_ENTRIES = 200;
const AUTOPSY_TIMEOUT_MS = 12_000;
const QA_TIMEOUT_MS = 15_000;

const VALID_ARCHETYPES: WhaleArchetype[] = [
  'SNIPER_SHARK',
  'MOMENTUM_ORCA',
  'EXIT_LIQUIDITY_BAIT',
  'DEEP_WATER_WHALE',
];

let cachedClient: OpenAI | null = null;
let cachedClientKey = '';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const autopsyCache = new Map<string, CacheEntry<AutopsyResponse>>();
const inFlightAutopsy = new Map<string, Promise<AutopsyResponse>>();

function getLlmClient(): OpenAI {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured in environment.');
  }
  const baseURL = (
    process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1'
  ).trim();
  const clientKey = `${baseURL}::${apiKey.length}:${apiKey.slice(-6)}`;

  if (!cachedClient || cachedClientKey !== clientKey) {
    cachedClient = new OpenAI({
      apiKey,
      baseURL,
      defaultHeaders: {
        'HTTP-Referer': 'https://krill.solana.app',
        'X-Title': 'Krill - Solana Copy-Trade Reality Check',
      },
    });
    cachedClientKey = clientKey;
  }

  return cachedClient;
}

function getCandidateModels(): string[] {
  const configured = [
    process.env.DEEPSEEK_MODEL,
    process.env.LLM_MODEL,
    process.env.LLM_FALLBACK_MODEL,
    DEFAULT_FREE_MODEL,
  ]
    .map((m) => m?.trim())
    .filter((m): m is string => Boolean(m));

  return Array.from(new Set(configured));
}

function buildAutopsyCacheKey(audit: WalletAuditResponse): string {
  const firstTx = audit.trades[0]?.txHash || 'none';
  const lastTx = audit.trades[audit.trades.length - 1]?.txHash || 'none';
  return `${audit.walletAddress}:${audit.summary.totalTrades}:${firstTx}:${lastTx}`;
}

function getCachedAutopsy(key: string): AutopsyResponse | null {
  const hit = autopsyCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    autopsyCache.delete(key);
    return null;
  }
  // Refresh LRU order
  autopsyCache.delete(key);
  autopsyCache.set(key, hit);
  return hit.value;
}

function setCachedAutopsy(key: string, value: AutopsyResponse): void {
  if (autopsyCache.size >= AUTOPSY_CACHE_MAX_ENTRIES) {
    const oldestKey = autopsyCache.keys().next().value;
    if (oldestKey) autopsyCache.delete(oldestKey);
  }
  autopsyCache.set(key, {
    value,
    expiresAt: Date.now() + AUTOPSY_CACHE_TTL_MS,
  });
}

function selectRepresentativeTrades(trades: SimulatedTrade[]): SimulatedTrade[] {
  if (trades.length <= 5) return trades;

  const picked = new Map<string, SimulatedTrade>();
  const add = (t: SimulatedTrade | undefined) => {
    if (!t) return;
    const key = `${t.txHash}:${t.kind}:${t.timestamp}`;
    if (!picked.has(key)) picked.set(key, t);
  };

  // 2 worst slippage/drag trades
  const byDrag = [...trades].sort((a, b) => b.totalDragBps - a.totalDragBps);
  add(byDrag[0]);
  add(byDrag[1]);

  // 2 largest volume trades
  const byVol = [...trades].sort((a, b) => b.whaleVolumeUsd - a.whaleVolumeUsd);
  add(byVol[0]);
  add(byVol[1]);

  // 1 most recent trade
  add(trades[0]);

  return Array.from(picked.values()).slice(0, 5);
}

function buildCompactTelemetry(audit: WalletAuditResponse) {
  return {
    wallet: audit.walletAddress,
    summary: {
      totalTrades: audit.summary.totalTrades,
      roundTrips: audit.summary.matchedRoundTrips,
      whalePnlUsd: Number(audit.summary.whaleRealizedPnlUsd.toFixed(2)),
      krillPnlUsd: Number(audit.summary.krillRealizedPnlUsd.toFixed(2)),
      alphaDecayPct: Number(audit.summary.alphaDecayPct.toFixed(1)),
      winRatePct: Number(audit.summary.winRatePct.toFixed(1)),
      latencySec: audit.summary.latencySec,
      clipSizeUsd: audit.summary.clipSizeUsd,
      avgPoolLiquidityUsd: Math.round(audit.summary.avgPoolLiquidityUsd),
    },
    breakdown: {
      score: audit.breakdown.score,
      verdict: audit.breakdown.verdict,
      medianHoldMin: Number(audit.breakdown.medianHoldMinutes.toFixed(1)),
      thinPoolPct: Number(audit.breakdown.thinPoolTradePct.toFixed(1)),
    },
    decayCurve: audit.decayCurve.map((d) => ({
      sec: d.latencySec,
      krillPnlUsd: Number(d.krillPnlUsd.toFixed(2)),
      retainedPct: Number(d.alphaRetentionPct.toFixed(1)),
    })),
    sampleTrades: selectRepresentativeTrades(audit.trades).map((t) => ({
      kind: t.kind,
      token: t.tokenSymbol,
      dex: t.poolDex,
      poolLiqUsd: Math.round(t.poolLiquidityUsd),
      volUsd: Math.round(t.whaleVolumeUsd),
      dragBps: Math.round(t.totalDragBps),
      whalePnlUsd: Number(t.whalePnlUsd.toFixed(2)),
      krillPnlUsd: Number(t.krillPnlUsd.toFixed(2)),
    })),
    topHoldings: audit.holdings.slice(0, 4).map((h) => ({
      symbol: h.symbol,
      valueUsd: Math.round(h.valueUsd),
      reserveUsd: h.totalReserveUsd ? Math.round(h.totalReserveUsd) : null,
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
        .slice(0, 4)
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

async function generateWhaleAutopsyFresh(
  audit: WalletAuditResponse
): Promise<AutopsyResponse> {
  const client = getLlmClient();
  const telemetry = buildCompactTelemetry(audit);

  const systemPrompt = [
    'You are Krill Whale Autopsy, a Solana copy-trade forensic analyst.',
    'STRICT RULE: Never invent or estimate numbers. Cite ONLY numbers present in the JSON telemetry.',
    'Return ONLY one valid JSON object (no markdown fences) with this exact schema:',
    '{"archetype":"SNIPER_SHARK|MOMENTUM_ORCA|EXIT_LIQUIDITY_BAIT|DEEP_WATER_WHALE","headline":"6-10 word verdict","verdict":"2 concise sentences citing exact decay %, hold time, and pool liquidity","keyFindings":["3 short bullet findings with exact telemetry numbers"],"reasoning":"1-2 sentences explaining the archetype and shield choice","krillShield":{"maxLatencySec":number,"minPoolLiquidityUsd":number,"maxClipUsd":number,"maxSlippageBps":number,"skipThinPools":boolean,"rationale":"1 short sentence"}}',
  ].join('\n');

  let lastError: unknown;
  for (const model of getCandidateModels()) {
    try {
      const completion = await client.chat.completions.create(
        {
          model,
          temperature: 0.2,
          max_tokens: 480,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Telemetry:\n${JSON.stringify(telemetry)}`,
            },
          ],
        },
        { signal: AbortSignal.timeout(AUTOPSY_TIMEOUT_MS) }
      );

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

  console.error(
    'LLM autopsy failed across models, using deterministic fallback:',
    lastError
  );
  return deriveDeterministicFallback(audit, 'deterministic-fallback');
}

export async function runWhaleAutopsy(
  audit: WalletAuditResponse,
  options?: { forceRefresh?: boolean }
): Promise<AutopsyResponse> {
  const cacheKey = buildAutopsyCacheKey(audit);

  if (!options?.forceRefresh) {
    const cached = getCachedAutopsy(cacheKey);
    if (cached) return cached;

    const existing = inFlightAutopsy.get(cacheKey);
    if (existing) return existing;
  }

  const promise = generateWhaleAutopsyFresh(audit)
    .then((result) => {
      // Only cache real LLM outputs so transient provider errors recover on retry
      if (
        result.modelUsed !== 'deterministic-fallback' &&
        !result.modelUsed.endsWith('(fallback-parsed)')
      ) {
        setCachedAutopsy(cacheKey, result);
      }
      return result;
    })
    .finally(() => {
      if (inFlightAutopsy.get(cacheKey) === promise) {
        inFlightAutopsy.delete(cacheKey);
      }
    });

  inFlightAutopsy.set(cacheKey, promise);
  return promise;
}

function buildQaMessages(
  audit: WalletAuditResponse,
  autopsy: AutopsyResponse | null | undefined,
  question: string
) {
  const telemetry = buildCompactTelemetry(audit);
  const compactAutopsy = autopsy
    ? {
        archetype: autopsy.archetype,
        headline: autopsy.headline,
        verdict: autopsy.verdict,
        krillShield: autopsy.krillShield,
      }
    : null;

  const systemPrompt =
    'You are the Krill Forensic Desk copilot. Answer concisely (2-4 sentences max) using ONLY the verified telemetry JSON. Never fabricate numbers; if the data does not contain the answer, say so directly.';

  return [
    { role: 'system' as const, content: systemPrompt },
    {
      role: 'user' as const,
      content: `Telemetry:\n${JSON.stringify(telemetry)}\nAutopsy:\n${JSON.stringify(compactAutopsy)}\nQuestion: ${question}`,
    },
  ];
}

export async function askWhaleQuestion(
  audit: WalletAuditResponse,
  autopsy: AutopsyResponse | null | undefined,
  question: string
): Promise<AutopsyQuestionResponse> {
  const client = getLlmClient();
  const messages = buildQaMessages(audit, autopsy, question);

  for (const model of getCandidateModels()) {
    try {
      const completion = await client.chat.completions.create(
        {
          model,
          temperature: 0.2,
          max_tokens: 320,
          messages,
        },
        { signal: AbortSignal.timeout(QA_TIMEOUT_MS) }
      );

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

export async function createWhaleQuestionStream(
  audit: WalletAuditResponse,
  autopsy: AutopsyResponse | null | undefined,
  question: string
): Promise<ReadableStream<Uint8Array>> {
  const client = getLlmClient();
  const messages = buildQaMessages(audit, autopsy, question);
  const models = getCandidateModels();

  let activeStream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk> | null =
    null;
  let activeModel = models[0] || DEFAULT_FREE_MODEL;
  let lastError: unknown;

  for (const model of models) {
    try {
      activeStream = await client.chat.completions.create(
        {
          model,
          temperature: 0.2,
          max_tokens: 320,
          stream: true,
          messages,
        },
        { signal: AbortSignal.timeout(QA_TIMEOUT_MS) }
      );
      activeModel = model;
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!activeStream) {
    const msg =
      lastError instanceof Error
        ? lastError.message
        : 'Unable to reach LLM provider for whale Q&A.';
    throw new Error(msg);
  }

  const encoder = new TextEncoder();
  const streamSource = activeStream;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        send({ type: 'meta', modelUsed: activeModel });
        for await (const chunk of streamSource) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) {
            send({ type: 'delta', text: delta });
          }
        }
        send({ type: 'done' });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Streaming interrupted.';
        send({ type: 'error', error: message });
      } finally {
        controller.close();
      }
    },
  });
}
