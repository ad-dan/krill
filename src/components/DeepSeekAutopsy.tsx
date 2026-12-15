'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Shield,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import {
  MoeSharkIcon,
  MoeTurtleIcon,
  MoeWhaleIcon,
} from '@/components/OceanIcons';
import { formatUsd } from '@/lib/format';
import type {
  AutopsyQuestionResponse,
  AutopsyResponse,
  KrillShield,
  WalletAuditResponse,
  WhaleArchetype,
} from '@/lib/types';

interface DeepSeekAutopsyProps {
  audit: WalletAuditResponse;
  autopsy: AutopsyResponse | null;
  loading: boolean;
  error: string | null;
  activeShield: KrillShield | null;
  onRunAutopsy: () => void;
  onToggleShield: (shield: KrillShield | null) => void;
}

const ARCHETYPE_META: Record<
  WhaleArchetype,
  {
    label: string;
    textClass: string;
    animal: 'whale' | 'shark';
  }
> = {
  SNIPER_SHARK: {
    label: 'Sniper shark',
    textClass: 'text-[#e06c75]',
    animal: 'shark',
  },
  EXIT_LIQUIDITY_BAIT: {
    label: 'Exit liquidity bait',
    textClass: 'text-[#e06c75]',
    animal: 'shark',
  },
  MOMENTUM_ORCA: {
    label: 'Momentum orca',
    textClass: 'text-[#ffa16c]',
    animal: 'whale',
  },
  DEEP_WATER_WHALE: {
    label: 'Deep water whale',
    textClass: 'text-[#4ebe96]',
    animal: 'whale',
  },
};

const QUICK_QUESTIONS = [
  'Why was my profit different from the whale?',
  'What trade size and wait time is safest here?',
  'Are small pools making this wallet risky to copy?',
];

export function DeepSeekAutopsy({
  audit,
  autopsy,
  loading,
  error,
  activeShield,
  onRunAutopsy,
  onToggleShield,
}: DeepSeekAutopsyProps) {
  const [showReasoning, setShowReasoning] = useState(false);
  const [question, setQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaHistory, setQaHistory] = useState<
    { q: string; a: string; model: string; streaming?: boolean }[]
  >([]);
  const [qaError, setQaError] = useState<string | null>(null);

  const askQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || qaLoading) return;
    setQaLoading(true);
    setQaError(null);
    setQuestion('');

    const itemIdx = qaHistory.length;
    setQaHistory((prev) => [
      ...prev,
      { q: trimmed, a: '', model: '', streaming: true },
    ]);

    try {
      const res = await fetch('/api/autopsy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audit,
          autopsy,
          question: trimmed,
          stream: true,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Failed to answer forensic question.');
      }

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accText = '';
        let accModel = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const line = rawEvent
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!line) continue;
            const payload = JSON.parse(line.slice(6)) as {
              type: 'meta' | 'delta' | 'done' | 'error';
              modelUsed?: string;
              text?: string;
              error?: string;
            };

            if (payload.type === 'meta' && payload.modelUsed) {
              accModel = payload.modelUsed;
            } else if (payload.type === 'delta' && payload.text) {
              accText += payload.text;
              const snapshotText = accText;
              const snapshotModel = accModel;
              setQaHistory((prev) =>
                prev.map((item, idx) =>
                  idx === itemIdx
                    ? { ...item, a: snapshotText, model: snapshotModel }
                    : item
                )
              );
            } else if (payload.type === 'error') {
              throw new Error(payload.error || 'Streaming interrupted.');
            }
          }
        }

        setQaHistory((prev) =>
          prev.map((item, idx) =>
            idx === itemIdx
              ? {
                  ...item,
                  a: accText.trim() || 'No response returned from the model.',
                  model: accModel,
                  streaming: false,
                }
              : item
          )
        );
      } else {
        const data = (await res.json()) as AutopsyQuestionResponse;
        setQaHistory((prev) =>
          prev.map((item, idx) =>
            idx === itemIdx
              ? { ...item, a: data.answer, model: data.modelUsed, streaming: false }
              : item
          )
        );
      }
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Question failed.');
      setQaHistory((prev) => prev.filter((_, idx) => idx !== itemIdx));
    } finally {
      setQaLoading(false);
    }
  };

  const archetypeCfg = autopsy ? ARCHETYPE_META[autopsy.archetype] : null;
  const isShieldApplied = Boolean(activeShield);

  return (
    <section className="space-y-8">
      {/* Direct Header — Zero Eyebrow, Zero Decorative Pill */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="flex items-center gap-4">
          {isShieldApplied ? (
            <MoeTurtleIcon size={48} />
          ) : archetypeCfg?.animal === 'shark' ? (
            <MoeSharkIcon size={48} />
          ) : (
            <MoeWhaleIcon size={48} />
          )}
          <div>
            <h1 className="fey-heading text-[26px] text-white">
              AI Breakdown
            </h1>
            <p className="mt-0.5 text-[14px] text-[#868f97]">
              Reads this wallet&apos;s CoinGecko and Jupiter numbers to explain how it trades.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {autopsy && archetypeCfg && (
            <span className={`text-[14px] font-semibold ${archetypeCfg.textClass}`}>
              {archetypeCfg.label}
            </span>
          )}
          <button
            type="button"
            onClick={onRunAutopsy}
            disabled={loading}
            className="kb-btn-primary inline-flex h-10 items-center gap-2 px-5 text-[13px] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Writing summary…
              </>
            ) : autopsy ? (
              'Refresh summary'
            ) : (
              'Write summary'
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="border-l-2 border-[#e06c75] bg-[#121212] px-4 py-3 text-[14px] text-[#ffc4cb]">
          {error}
        </div>
      )}

      {loading && !autopsy ? (
        <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <MoeWhaleIcon size={60} />
          <p className="text-[15px] font-semibold text-white">
            Reading this wallet&apos;s trade history…
          </p>
          <p className="text-[14px] text-[#868f97]">
            Working out what kind of trader this is and setting safety limits.
          </p>
        </div>
      ) : autopsy ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Forensic Memo */}
          <div className="space-y-5 lg:col-span-7">
            <div className="space-y-2">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
                {autopsy.headline}
              </h2>
              <p className="max-w-[62ch] text-[14px] leading-[1.6] text-[#cfd5db]">
                {autopsy.verdict}
              </p>
            </div>

            {autopsy.keyFindings.length > 0 && (
              <ul className="space-y-2.5 border-t border-white/[0.08] pt-4">
                {autopsy.keyFindings.map((finding, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-[14px] leading-[1.55] text-[#cfd5db]"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff8547]" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[13px] text-[#8a939e]">
              <span>Model: {autopsy.modelUsed}</span>
              {autopsy.reasoning && (
                <button
                  type="button"
                  onClick={() => setShowReasoning((v) => !v)}
                  className="inline-flex items-center gap-1 text-[#cfd5db] transition-colors duration-150 hover:text-white"
                >
                  {showReasoning ? (
                    <>
                      Hide reasoning <ChevronUp className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Show reasoning <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </div>

            {showReasoning && autopsy.reasoning && (
              <div className="kb-surface p-4 text-[13px] leading-[1.55] text-[#8a939e] whitespace-pre-wrap">
                {autopsy.reasoning}
              </div>
            )}
          </div>

          {/* Right: Executable Krill Shield Panel */}
          <div className="kb-surface flex flex-col justify-between p-6 space-y-5 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <MoeTurtleIcon size={38} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
                      <Shield className="h-4 w-4 text-[#4ebe96]" />
                      Krill Shield limits
                    </div>
                    <div className="text-[13px] text-[#868f97]">
                      {isShieldApplied
                        ? 'On, small pools skipped'
                        : 'Skip risky pools in tests and on Jupiter'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-y border-white/[0.08] py-4 text-[13px]">
                <div>
                  <div className="text-[#868f97]">Max wait time</div>
                  <div className="tnum mt-0.5 text-[16px] font-semibold text-white">
                    ≤ {autopsy.krillShield.maxLatencySec}s
                  </div>
                </div>
                <div>
                  <div className="text-[#868f97]">Smallest pool</div>
                  <div className="tnum mt-0.5 text-[16px] font-semibold text-white">
                    ≥ {formatUsd(autopsy.krillShield.minPoolLiquidityUsd, true)}
                  </div>
                </div>
                <div>
                  <div className="text-[#868f97]">Max per trade</div>
                  <div className="tnum mt-0.5 text-[16px] font-semibold text-white">
                    ≤ {formatUsd(autopsy.krillShield.maxClipUsd, true)}
                  </div>
                </div>
                <div>
                  <div className="text-[#868f97]">Max slippage</div>
                  <div className="tnum mt-0.5 text-[16px] font-semibold text-white">
                    ≤ {(autopsy.krillShield.maxSlippageBps / 100).toFixed(2)}%
                  </div>
                </div>
              </div>

              <p className="text-[13px] leading-[1.55] text-[#868f97]">
                {autopsy.krillShield.rationale}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onToggleShield(isShieldApplied ? null : autopsy.krillShield)
              }
              className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold transition-colors duration-150 ${
                isShieldApplied
                  ? 'border border-[#e06c75]/60 bg-transparent text-[#e06c75] hover:bg-[#e06c75]/10'
                  : 'kb-btn-primary'
              }`}
            >
              {isShieldApplied ? (
                <>
                  <ShieldOff className="h-4 w-4" />
                  Turn off Krill Shield
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Turn on Krill Shield
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <MoeWhaleIcon size={56} />
          <p className="text-[14px] text-[#868f97]">
            Click <strong className="text-white">Write summary</strong> to see how this wallet trades and get suggested safety limits.
          </p>
        </div>
      )}

      {/* Ask About This Wallet */}
      <div className="border-t border-white/[0.08] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[16px] font-semibold text-white">
            Ask about this wallet
          </h3>
          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={qaLoading}
                onClick={() => askQuestion(q)}
                className="text-[13px] text-[#4da3ff] transition-colors duration-150 hover:text-white disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {qaHistory.length > 0 && (
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {qaHistory.map((item, idx) => (
              <div
                key={idx}
                className="kb-surface p-4 space-y-2 text-[14px]"
              >
                <div className="font-medium text-[#ff8547]">Q: {item.q}</div>
                <div className="flex items-start gap-2.5">
                  <MoeWhaleIcon size={28} className="mt-0.5" />
                  <div className="leading-[1.55] text-[#cfd5db] whitespace-pre-wrap">
                    {item.a || (item.streaming ? 'Thinking…' : '')}
                    {item.streaming && (
                      <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-[#ff8547] align-middle" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {qaError && <div className="text-[13px] text-[#f26d7d]">{qaError}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex items-center gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask why profit dropped, how big the pools are, or if a trade looks risky…"
            disabled={qaLoading}
            className="kb-input h-11 flex-1 px-4 text-[14px] placeholder:text-[#8a939e]"
          />
          <button
            type="submit"
            disabled={qaLoading || !question.trim()}
            className="kb-btn-primary inline-flex h-11 items-center gap-1.5 px-5 text-[14px] disabled:opacity-45"
          >
            {qaLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Ask
          </button>
        </form>
      </div>
    </section>
  );
}
