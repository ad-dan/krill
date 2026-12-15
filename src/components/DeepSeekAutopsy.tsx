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
  Sparkles,
} from 'lucide-react';
import { DafeiyuAvatar, type DafeiyuPose } from '@/components/DafeiyuAvatar';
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
    badgeClass: string;
    pose: DafeiyuPose;
  }
> = {
  SNIPER_SHARK: {
    label: 'Sniper Shark',
    badgeClass: 'border-[#e06c75]/50 text-[#e06c75] bg-[#e06c75]/10',
    pose: 'surprised',
  },
  EXIT_LIQUIDITY_BAIT: {
    label: 'Exit Liquidity Bait',
    badgeClass: 'border-[#e06c75]/55 text-[#e06c75] bg-[#e06c75]/12',
    pose: 'angry',
  },
  MOMENTUM_ORCA: {
    label: 'Momentum Orca',
    badgeClass: 'border-[#ffa16c]/50 text-[#ffa16c] bg-[#ffa16c]/10',
    pose: 'thinking',
  },
  DEEP_WATER_WHALE: {
    label: 'Deep Water Whale',
    badgeClass: 'border-[#4ebe96]/50 text-[#4ebe96] bg-[#4ebe96]/10',
    pose: 'happy',
  },
};

const QUICK_QUESTIONS = [
  'Why did Krill PnL diverge from the whale?',
  'What clip size & latency limit is safest here?',
  'Are thin pools creating exit-liquidity risk?',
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
    { q: string; a: string; model: string }[]
  >([]);
  const [qaError, setQaError] = useState<string | null>(null);

  const askQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || qaLoading) return;
    setQaLoading(true);
    setQaError(null);
    setQuestion('');

    try {
      const res = await fetch('/api/autopsy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audit,
          autopsy,
          question: trimmed,
        }),
      });
      const data = (await res.json()) as AutopsyQuestionResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to answer forensic question.');
      }
      setQaHistory((prev) => [
        ...prev,
        { q: trimmed, a: data.answer, model: data.modelUsed },
      ]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Question failed.');
    } finally {
      setQaLoading(false);
    }
  };

  const archetypeCfg = autopsy ? ARCHETYPE_META[autopsy.archetype] : null;
  const isShieldApplied = Boolean(activeShield);

  const headerPose: DafeiyuPose = loading
    ? 'thinking'
    : isShieldApplied
      ? 'helmet'
      : archetypeCfg?.pose ?? 'greeting';

  return (
    <section className="fey-card p-6 space-y-6">
      {/* Header with Circular Dafeiyu Avatar (Fey Insider Card idiom) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <DafeiyuAvatar pose={headerPose} size={56} />
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-medium text-[#868f97]">
                Big Fat Fish · AI Whale Autopsy
              </p>
              <span className="rounded-full border border-[#ffa16c]/45 px-2 py-0.5 text-[10px] font-medium text-[#ffa16c]">
                Beta
              </span>
            </div>
            <h2 className="fey-heading mt-0.5 text-[20px] text-white">
              Forensic Memo &amp; Krill Shield
            </h2>
            <p className="text-[12px] text-[#868f97]">
              Explains deterministic CoinGecko &amp; Jupiter numbers only — never fabricates metrics.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {autopsy && archetypeCfg && (
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-medium uppercase ${archetypeCfg.badgeClass}`}
            >
              {archetypeCfg.label}
            </span>
          )}
          <button
            type="button"
            onClick={onRunAutopsy}
            disabled={loading}
            className="fey-pill-cta inline-flex h-9 items-center gap-1.5 px-4 text-[12px] font-medium disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffa16c]" />
                Dissecting…
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[#ffa16c]" />
                {autopsy ? 'Re-run Autopsy' : 'Generate Autopsy'}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[10px] border border-[#e06c75]/40 bg-[#e06c75]/10 px-4 py-3 text-[13px] text-[#f3b0b5]">
          {error}
        </div>
      )}

      {loading && !autopsy ? (
        <div className="fey-well flex flex-col items-center justify-center gap-3 py-10 text-center">
          <DafeiyuAvatar
            pose="thinking"
            size={84}
            framed={false}
            className="animate-pulse"
          />
          <div className="space-y-1">
            <p className="text-[14px] font-medium text-white">
              Big Fat Fish is dissecting this whale&apos;s fills…
            </p>
            <p className="text-[12px] text-[#868f97]">
              Classifying archetype and synthesizing Krill Shield guardrails.
            </p>
          </div>
        </div>
      ) : autopsy ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Forensic Memo */}
          <div className="fey-well p-5 space-y-4 lg:col-span-7">
            <div className="space-y-1.5">
              <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                {autopsy.headline}
              </h3>
              <p className="text-[13px] leading-[1.55] text-[#cccccc]">
                {autopsy.verdict}
              </p>
            </div>

            {autopsy.keyFindings.length > 0 && (
              <ul className="space-y-2 border-t border-white/[0.07] pt-3.5">
                {autopsy.keyFindings.map((finding, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-[13px] leading-[1.5] text-[#cccccc]"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ffa16c]" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-[#868f97]">
              <span>Model: {autopsy.modelUsed}</span>
              {autopsy.reasoning && (
                <button
                  type="button"
                  onClick={() => setShowReasoning((v) => !v)}
                  className="inline-flex items-center gap-1 text-[#cccccc] hover:text-white"
                >
                  {showReasoning ? (
                    <>
                      Hide reasoning <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Show reasoning <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>

            {showReasoning && autopsy.reasoning && (
              <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] p-3.5 text-[12px] leading-[1.5] text-[#868f97] whitespace-pre-wrap">
                {autopsy.reasoning}
              </div>
            )}
          </div>

          {/* Right: Executable Krill Shield Card */}
          <div className="fey-well flex flex-col justify-between p-5 space-y-4 lg:col-span-5">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <DafeiyuAvatar
                    pose={isShieldApplied ? 'helmet' : 'greeting'}
                    size={38}
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                      <Shield className="h-3.5 w-3.5 text-[#4ebe96]" />
                      Krill Shield Guardrails
                    </div>
                    <div className="text-[11px] text-[#868f97]">
                      {isShieldApplied
                        ? 'Helmet on — thin pools blocked'
                        : 'Ready to enforce on sim & Jupiter'}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase ${
                    isShieldApplied
                      ? 'border-[#4ebe96]/50 text-[#4ebe96]'
                      : 'border-[#525252] text-[#868f97]'
                  }`}
                >
                  {isShieldApplied ? 'Armed' : 'Standby'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] px-3 py-2">
                  <div className="text-[10px] text-[#868f97]">Max Latency</div>
                  <div className="tnum mt-0.5 font-semibold text-white">
                    ≤ {autopsy.krillShield.maxLatencySec}s
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] px-3 py-2">
                  <div className="text-[10px] text-[#868f97]">Min Pool Liq</div>
                  <div className="tnum mt-0.5 font-semibold text-white">
                    ≥ {formatUsd(autopsy.krillShield.minPoolLiquidityUsd, true)}
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] px-3 py-2">
                  <div className="text-[10px] text-[#868f97]">Max Clip Size</div>
                  <div className="tnum mt-0.5 font-semibold text-white">
                    ≤ {formatUsd(autopsy.krillShield.maxClipUsd)}
                  </div>
                </div>
                <div className="rounded-[10px] border border-white/[0.07] bg-[#0b0b0b] px-3 py-2">
                  <div className="text-[10px] text-[#868f97]">Max Slippage</div>
                  <div className="tnum mt-0.5 font-semibold text-white">
                    ≤ {autopsy.krillShield.maxSlippageBps} bps
                  </div>
                </div>
              </div>

              <p className="text-[12px] leading-[1.5] text-[#868f97]">
                {autopsy.krillShield.rationale}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onToggleShield(isShieldApplied ? null : autopsy.krillShield)
              }
              className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border text-[13px] font-medium transition ${
                isShieldApplied
                  ? 'border-[#e06c75]/55 bg-[#0b0b0b] text-[#e06c75] hover:border-[#e06c75]'
                  : 'fey-pill-cta'
              }`}
            >
              {isShieldApplied ? (
                <>
                  <ShieldOff className="h-4 w-4" />
                  Disarm Krill Shield
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-[#4ebe96]" />
                  Arm Krill Shield
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="fey-well flex flex-col items-center justify-center gap-3 py-8 text-center">
          <DafeiyuAvatar pose="sleeping" size={76} framed={false} />
          <p className="text-[13px] text-[#868f97]">
            Click <strong className="text-white">Generate Autopsy</strong> to wake Big Fat Fish and synthesize Krill Shield guardrails.
          </p>
        </div>
      )}

      {/* Forensic Desk Q&A */}
      <div className="border-t border-white/[0.07] pt-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#868f97]">
            Ask the Forensic Desk
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={qaLoading}
                onClick={() => askQuestion(q)}
                className="fey-pill-ghost px-3 py-1 text-[11px] disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {qaHistory.length > 0 && (
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {qaHistory.map((item, idx) => (
              <div key={idx} className="fey-well p-3.5 space-y-2 text-[13px]">
                <div className="font-medium text-[#ffa16c]">Q: {item.q}</div>
                <div className="flex items-start gap-2.5">
                  <DafeiyuAvatar pose="speaking" size={30} className="mt-0.5" />
                  <div className="leading-[1.5] text-[#cccccc] whitespace-pre-wrap">
                    {item.a}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {qaError && <div className="text-[12px] text-[#e06c75]">{qaError}</div>}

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
            placeholder="Ask Big Fat Fish about latency decay, pool depth, or specific trade risks…"
            disabled={qaLoading}
            className="fey-well h-10 flex-1 px-4 text-[13px] text-white placeholder:text-[#868f97] focus:border-[#cccccc] focus:outline-none"
          />
          <button
            type="submit"
            disabled={qaLoading || !question.trim()}
            className="fey-pill-cta inline-flex h-10 items-center gap-1.5 px-5 text-[12px] font-medium disabled:opacity-45"
          >
            {qaLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Ask
          </button>
        </form>
      </div>
    </section>
  );
}
