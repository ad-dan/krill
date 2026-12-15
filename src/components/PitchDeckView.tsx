'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Brain,
  Check,
  Compass,
  Database,
  ExternalLink,
  Gauge,
  Home,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  StickyNote,
  Table2,
  TrendingDown,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { KrillLogo } from '@/components/KrillLogo';
import {
  MoeSharkIcon,
  MoeTurtleIcon,
  MoeWhaleIcon,
} from '@/components/OceanIcons';
import type { WhaleCandidate } from '@/lib/types';

const TOTAL_SLIDES = 6;
const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;

interface DiscoverApiResponse {
  whales?: WhaleCandidate[];
  poolCount?: number;
  fetchedAt?: string;
}

const SLIDE_NOTES: Record<number, { title: string; script: string }> = {
  1: {
    title: 'Opening · KrillBill on Solana',
    script:
      'KrillBill is a copy-trade reality check and whale forensics app for Solana. Paste any wallet address and see what you would actually make copying its trades a few seconds late, powered by live CoinGecko Pro and Jupiter data.',
  },
  2: {
    title: 'The Problem · Whale PnL Is a Mirage',
    script:
      'Seeing a Solana wallet with huge realized profit does not mean you can copy it profitably. By the time your alert fires, prices have moved, thin pools cause heavy slippage, and some top traders dump right into their copiers.',
  },
  3: {
    title: 'What KrillBill Does · Audit Before You Copy',
    script:
      'KrillBill computes a deterministic 0 to 100 Copyability Score, replays real trades 2 to 60 seconds late at your exact trade size, runs an AI Whale Autopsy on verified numbers, and generates executable Krill Shield guardrails.',
  },
  4: {
    title: 'How to Use It · 4 Simple Steps',
    script:
      'Using KrillBill takes seconds and requires no wallet connection to audit. Pick a live trending whale or paste an address, slide your copy delay and clip size, apply the AI-generated Krill Shield, and verify live quotes on Jupiter.',
  },
  5: {
    title: 'Real Numbers Only · CoinGecko + Jupiter Core',
    script:
      'Every PnL, latency drift, pool liquidity figure, and swap quote is computed deterministically from CoinGecko Pro onchain endpoints and Jupiter Swap v1. The AI sits strictly on top of verified JSON metrics and never fabricates numbers.',
  },
  6: {
    title: 'Closing · Check the Wallet Before You Copy',
    script:
      'Before you copy another Solana whale, run a reality check with KrillBill. Built for the Long Tail: Trading & Financial Markets with CoinGecko Data Hackathon on Solana.',
  },
};

const HERO_TYPED_LINES = [
  'Paste any Solana wallet · Replay trades 2s–60s late',
  'Copyability Score · Latency Decay · Slippage Modeling',
  'AI Whale Autopsy · Krill Shield · Live Jupiter Guard',
];

function clampSlide(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(TOTAL_SLIDES, Math.round(n)));
}

function formatShortAddr(addr: string): string {
  if (addr.length <= 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function formatCompactUsd(val: number): string {
  const sign = val < 0 ? '-' : val > 0 ? '+' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

function CornerBrackets({
  size = 12,
  colorClass = 'border-[#ff6a2b]',
}: {
  size?: number;
  colorClass?: string;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`pointer-events-none absolute -top-px -left-px border-t-2 border-l-2 ${colorClass}`}
      />
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`pointer-events-none absolute -top-px -right-px border-t-2 border-r-2 ${colorClass}`}
      />
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`pointer-events-none absolute -bottom-px -left-px border-b-2 border-l-2 ${colorClass}`}
      />
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={`pointer-events-none absolute -bottom-px -right-px border-b-2 border-r-2 ${colorClass}`}
      />
    </>
  );
}

function useTypedLoop(lines: string[], active: boolean, reducedMotion: boolean) {
  const [lineIdx, setLineIdx] = useState(0);
  const [charCount, setCharCount] = useState(lines[0]?.length ?? 0);
  const [phase, setPhase] = useState<'typing' | 'hold' | 'deleting'>('hold');

  useEffect(() => {
    if (!active || reducedMotion) {
      setLineIdx(0);
      setCharCount(lines[0]?.length ?? 0);
      setPhase('hold');
      return;
    }

    const current = lines[lineIdx] ?? '';
    if (phase === 'hold') {
      const t = setTimeout(() => setPhase('deleting'), 2200);
      return () => clearTimeout(t);
    }
    if (phase === 'deleting') {
      if (charCount > 0) {
        const t = setTimeout(() => setCharCount((c) => c - 1), 16);
        return () => clearTimeout(t);
      }
      setLineIdx((i) => (i + 1) % lines.length);
      setPhase('typing');
      return;
    }
    if (charCount < current.length) {
      const t = setTimeout(() => setCharCount((c) => c + 1), 28);
      return () => clearTimeout(t);
    }
    setPhase('hold');
  }, [active, reducedMotion, lines, lineIdx, charCount, phase]);

  const current = lines[lineIdx] ?? '';
  return reducedMotion ? (lines[0] ?? '') : current.slice(0, charCount);
}

export function PitchDeckView() {
  const [slide, setSlide] = useState(1);
  const [scale, setScale] = useState(0.75);
  const [notesOpen, setNotesOpen] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [liveWhales, setLiveWhales] = useState<WhaleCandidate[]>([]);
  const [poolCount, setPoolCount] = useState<number | null>(null);

  const slideRef = useRef(slide);
  const notesOpenRef = useRef(notesOpen);
  const touchStartXRef = useRef<number | null>(null);

  slideRef.current = slide;
  notesOpenRef.current = notesOpen;

  // Hydrate live CoinGecko trending whales cleanly
  useEffect(() => {
    let active = true;
    fetch('/api/discover')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DiscoverApiResponse | null) => {
        if (!active || !data) return;
        if (Array.isArray(data.whales)) {
          setLiveWhales(data.whales.slice(0, 3));
        }
        if (typeof data.poolCount === 'number') {
          setPoolCount(data.poolCount);
        }
      })
      .catch(() => {
        // Non-blocking: pitch deck still displays cleanly without live feed
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('slide');
    if (raw) {
      const parsed = clampSlide(Number.parseInt(raw, 10));
      setSlide(parsed);
    } else {
      window.history.replaceState(null, '', '/pitch?slide=1');
    }
  }, []);

  const goToSlide = useCallback((nextRaw: number) => {
    const next = clampSlide(nextRaw);
    setSlide(next);
    const targetUrl = `/pitch?slide=${next}`;
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.replaceState(null, '', targetUrl);
    }
  }, []);

  useEffect(() => {
    let rafId: number | null = null;
    const updateScale = () => {
      const nextScale = Math.min(
        window.innerWidth / STAGE_WIDTH,
        window.innerHeight / STAGE_HEIGHT
      );
      setScale(Math.max(0.2, nextScale));
    };
    const onResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateScale();
      });
    };
    updateScale();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!autoAdvance) return;
    const id = window.setInterval(() => {
      setSlide((prev) => {
        if (prev >= TOTAL_SLIDES) {
          setAutoAdvance(false);
          return prev;
        }
        const next = prev + 1;
        window.history.replaceState(null, '', `/pitch?slide=${next}`);
        return next;
      });
    }, 10_000);
    return () => window.clearInterval(id);
  }, [autoAdvance]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goToSlide(slideRef.current + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToSlide(slideRef.current - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToSlide(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        goToSlide(TOTAL_SLIDES);
      } else if (e.key >= '1' && e.key <= String(TOTAL_SLIDES)) {
        e.preventDefault();
        goToSlide(Number.parseInt(e.key, 10));
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesOpen((o) => !o);
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setAutoAdvance((a) => !a);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && notesOpenRef.current) {
        e.preventDefault();
        setNotesOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToSlide, toggleFullscreen]);

  const handleStageClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, [data-no-slide-nav]')) {
        return;
      }
      const ratio = e.clientX / Math.max(1, window.innerWidth);
      if (ratio < 0.25) {
        goToSlide(slideRef.current - 1);
      } else {
        goToSlide(slideRef.current + 1);
      }
    },
    [goToSlide]
  );

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button, [data-no-slide-nav]')) {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (touchStartXRef.current === null) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
      const deltaX = endX - touchStartXRef.current;
      touchStartXRef.current = null;
      if (Math.abs(deltaX) < 48) return;
      if (deltaX < 0) {
        goToSlide(slideRef.current + 1);
      } else {
        goToSlide(slideRef.current - 1);
      }
    },
    [goToSlide]
  );

  const hideTopBrand = slide === 1 || slide === 6;
  const noteInfo = SLIDE_NOTES[slide] ?? SLIDE_NOTES[1];

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#060607] text-[#f8f8f5] select-none">
      {/* Scaled 1920x1080 Presentation Stage */}
      <div
        id="pitch-stage"
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
        className="absolute origin-center bg-[#060607] overflow-hidden cursor-pointer will-change-transform"
      >
        {/* Recessed dot grid + Instrument Faceplate Bezel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 pitch-dot-grid"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[32px] border border-white/[0.11]"
        >
          <CornerBrackets size={10} colorClass="border-white/30" />
        </div>

        {/* Persistent Top-Left Brand Chrome (Hidden on Slide 1 & Slide 6) */}
        <div
          className={`absolute left-[64px] top-[52px] z-30 flex items-center gap-4 transition-opacity duration-300 ${
            hideTopBrand ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <Link
            href="/"
            data-no-slide-nav
            className="inline-flex items-center gap-3 text-[#f8f8f5] hover:text-[#ff9d5c] transition-colors"
          >
            <KrillLogo size={26} />
            <span className="text-[21px] font-bold tracking-[-0.03em] leading-none">
              Krill<span className="text-[#ff9d5c]">Bill</span>
            </span>
          </Link>
          <span className="h-4 w-px bg-white/[0.14]" />
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#868f97] tabular-nums"
          >
            SOLANA WHALE FORENSICS // PITCH DECK
          </span>
        </div>

        {/* Persistent Top-Right Utility Controls */}
        <div
          data-no-slide-nav
          className="absolute right-[64px] top-[48px] z-30 flex items-center gap-2.5"
        >
          {autoAdvance && (
            <span
              style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#ff6a2b]/45 bg-[#140d09] text-[12px] font-semibold tracking-[0.08em] uppercase text-[#ff9d5c] tabular-nums"
            >
              <span className="w-2 h-2 rounded-full bg-[#ff6a2b] animate-pulse" />
              AUTO 10S
            </span>
          )}

          <button
            type="button"
            onClick={() => setNotesOpen((o) => !o)}
            className={`px-3 py-1.5 border text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              notesOpen
                ? 'border-[#ff6a2b]/60 bg-[#140d09] text-[#ff9d5c]'
                : 'border-white/[0.12] bg-[#0b0b0b] text-[#a6a09a] hover:text-white hover:border-white/[0.25]'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoAdvance((a) => !a)}
            className={`px-3 py-1.5 border text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              autoAdvance
                ? 'border-[#ff6a2b]/60 bg-[#140d09] text-[#ff9d5c]'
                : 'border-white/[0.12] bg-[#0b0b0b] text-[#a6a09a] hover:text-white hover:border-white/[0.25]'
            }`}
          >
            {autoAdvance ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Auto</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="px-3 py-1.5 border border-white/[0.12] bg-[#0b0b0b] text-[#a6a09a] hover:text-white hover:border-white/[0.25] text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Full'}</span>
          </button>

          <Link
            href="/"
            className="px-3 py-1.5 border border-white/[0.12] bg-[#0b0b0b] text-[#a6a09a] hover:text-white hover:border-white/[0.25] text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>

          <Link
            href="/app"
            className="px-3.5 py-1.5 border border-[#ff6a2b]/55 bg-[#1a0f0a] text-[#ff9d5c] hover:bg-[#ff6a2b] hover:text-black text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Open App</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Active Slide Content */}
        <div key={slide} className="relative z-10 w-full h-full">
          {slide === 1 && (
            <SlideHero
              liveWhalesCount={liveWhales.length}
              poolCount={poolCount}
              reducedMotion={reducedMotion}
            />
          )}
          {slide === 2 && <SlideProblem />}
          {slide === 3 && <SlideSolution reducedMotion={reducedMotion} />}
          {slide === 4 && <SlideHowToUse />}
          {slide === 5 && (
            <SlideArchitecture
              topWhale={liveWhales[0] ?? null}
              reducedMotion={reducedMotion}
            />
          )}
          {slide === 6 && <SlideClosing />}
        </div>

        {/* Persistent Bottom-Left Keyboard Hint + CoinGecko Attribution */}
        <div className="absolute left-[64px] bottom-[50px] z-30 flex items-center gap-5 text-[14px] text-[#868f97] tabular-nums">
          <span>← → / space / click · 1–6 jump · F fullscreen · N notes · A auto</span>
          <span className="h-3.5 w-px bg-white/[0.14]" />
          <span data-no-slide-nav className="text-[13px] text-[#868f97]">
            Data powered by{' '}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#cccccc] hover:text-[#ff9d5c] underline decoration-white/20 underline-offset-4 transition-colors"
            >
              CoinGecko API
            </a>
          </span>
        </div>

        {/* Persistent Bottom-Right LED Segment Pips + Prev/Next + Counter */}
        <div
          data-no-slide-nav
          className="absolute right-[64px] bottom-[44px] z-30 flex items-center gap-5"
        >
          <div className="flex items-center gap-1.5" aria-label="Slide selector">
            {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
              const target = idx + 1;
              const active = target === slide;
              return (
                <button
                  key={target}
                  type="button"
                  onClick={() => goToSlide(target)}
                  aria-label={`Go to slide ${target}`}
                  className={`h-2.5 transition-all cursor-pointer ${
                    active
                      ? 'w-7 bg-[#ff6a2b]'
                      : 'w-2.5 bg-white/[0.16] hover:bg-white/[0.38]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center border border-white/[0.12] bg-[#0b0b0b]">
            <button
              type="button"
              onClick={() => goToSlide(slide - 1)}
              disabled={slide <= 1}
              aria-label="Previous slide"
              className="px-3 py-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#a6a09a] hover:text-white hover:bg-[#191919] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              Prev
            </button>
            <div className="w-px h-5 bg-white/[0.11]" />
            <button
              type="button"
              onClick={() => goToSlide(slide + 1)}
              disabled={slide >= TOTAL_SLIDES}
              aria-label="Next slide"
              className="px-3 py-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#a6a09a] hover:text-white hover:bg-[#191919] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              Next
            </button>
          </div>

          <div
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="text-[20px] tabular-nums leading-none"
          >
            <span className="text-white font-bold">
              {String(slide).padStart(2, '0')}
            </span>
            <span className="text-[#868f97]"> / 0{TOTAL_SLIDES}</span>
          </div>
        </div>

        {/* Bottom-Edge Progress Hairline */}
        <div className="absolute bottom-[32px] left-[32px] right-[32px] h-[3px] bg-white/[0.06] z-30">
          <div
            style={{ transform: `scaleX(${slide / TOTAL_SLIDES})` }}
            className="h-full w-full bg-[#ff6a2b] origin-left transition-transform duration-500 ease-[cubic-bezier(0.16,0.84,0.24,1)]"
          />
        </div>
      </div>

      {/* Speaker Notes Drawer */}
      {notesOpen && (
        <div
          data-no-slide-nav
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-50 w-[min(960px,92vw)] border border-white/[0.18] bg-[#0b0b0b]/95 backdrop-blur-md p-5"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/[0.11]">
            <div className="flex items-center gap-3">
              <span
                style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ff9d5c] tabular-nums"
              >
                SLIDE 0{slide} / 0{TOTAL_SLIDES} · ~10S
              </span>
              <span className="text-[13px] font-semibold text-white">
                {noteInfo.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              aria-label="Close speaker notes"
              className="w-8 h-8 border border-white/[0.12] bg-[#131313] text-[#a6a09a] hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-3 text-[15px] leading-[1.55] text-white/90">
            {noteInfo.script}
          </p>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   SLIDE 1 · HERO (KrillBill Logo Centerpiece + Live Telemetry Strip)
   ============================================================================ */
const SlideHero = React.memo(function SlideHero({
  liveWhalesCount,
  poolCount,
  reducedMotion,
}: {
  liveWhalesCount: number;
  poolCount: number | null;
  reducedMotion: boolean;
}) {
  const typedText = useTypedLoop(HERO_TYPED_LINES, true, reducedMotion);

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center px-[120px]">
      {/* Radial ember glow centered behind the reticle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[110px] left-1/2 -translate-x-1/2 w-[820px] h-[460px] bg-[radial-gradient(ellipse_at_center,rgba(255,106,43,0.18)_0%,transparent_66%)]"
      />

      {/* Precision Calibration Reticle + KrillLogo */}
      <div
        style={{ '--d': 0.04 } as React.CSSProperties}
        className="pitch-stagger-scale relative flex flex-col items-center mb-9"
      >
        <div className="relative w-[300px] h-[300px] border border-white/[0.14] bg-[#0b0b0b] flex items-center justify-center">
          <CornerBrackets size={18} colorClass="border-[#ff6a2b]" />

          <svg
            viewBox="0 0 300 300"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <circle
              cx="150"
              cy="150"
              r="126"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
              strokeDasharray="3 7"
            />
            <circle
              cx="150"
              cy="150"
              r="102"
              fill="none"
              stroke="rgba(255,106,43,0.26)"
              strokeWidth="1"
            />
            <line x1="0" y1="150" x2="32" y2="150" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="268" y1="150" x2="300" y2="150" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="150" y1="0" x2="150" y2="32" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="150" y1="268" x2="150" y2="300" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          </svg>

          <KrillLogo size={172} />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <span className="text-[36px] font-bold tracking-[-0.04em] text-white leading-none">
            Krill<span className="text-[#ff9d5c]">Bill</span>
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#4ebe96]" />
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#868f97]"
          >
            SOLANA COPY-TRADE REALITY CHECK
          </span>
        </div>
      </div>

      {/* Headline */}
      <h1
        style={{ '--d': 0.14 } as React.CSSProperties}
        className="pitch-stagger text-[62px] font-bold leading-[1.03] tracking-[-0.04em] text-center text-white"
      >
        Copying a whale?{' '}
        <span className="text-[#ff9d5c]">See what you&apos;d actually make.</span>
      </h1>

      {/* Subtitle */}
      <p
        style={{ '--d': 0.22 } as React.CSSProperties}
        className="pitch-stagger mt-4 max-w-[980px] text-[23px] leading-[1.42] text-center text-[#a6a09a]"
      >
        Audit any Solana wallet before you copy a single trade — deterministic latency decay,
        pool slippage modeling, AI Whale Autopsy, and live{' '}
        <span className="text-white font-semibold">Jupiter</span> guardrails powered by{' '}
        <span className="text-white font-semibold">CoinGecko Pro</span>.
      </p>

      {/* Recessed Ticker Bar */}
      <div
        style={{ '--d': 0.3, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
        className="pitch-stagger mt-7 px-6 py-3 border border-white/[0.14] bg-[#0b0b0b] flex items-center gap-3 min-w-[680px] justify-center"
      >
        <span className="text-[#ff6a2b] text-[18px] font-bold">&gt;_</span>
        <span className="text-[18px] text-[#f8f8f5] tracking-[0.01em] tabular-nums">
          {typedText}
        </span>
        <span className="pitch-cursor" aria-hidden="true" />
      </div>

      {/* Bottom Hairline Telemetry Strip */}
      <div
        style={{ '--d': 0.38 } as React.CSSProperties}
        className="pitch-stagger mt-7 grid grid-cols-3 divide-x divide-white/[0.11] border border-white/[0.11] bg-[#0b0b0b] text-[15px] tabular-nums"
      >
        <div className="px-7 py-3.5 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#4ebe96]" />
          <span className="text-[#868f97] uppercase text-[12px] tracking-[0.08em]">
            Solana Feed
          </span>
          <span className="text-white font-semibold">
            {poolCount
              ? `${poolCount} Trending Pools · ${liveWhalesCount || 3}+ Whales`
              : 'Live CoinGecko Pro Onchain'}
          </span>
        </div>
        <div className="px-7 py-3.5 flex items-center gap-2.5">
          <span className="text-[#868f97] uppercase text-[12px] tracking-[0.08em]">
            Math Engine
          </span>
          <span className="text-white font-semibold">100% Deterministic · Zero Fakes</span>
        </div>
        <div className="px-7 py-3.5 flex items-center gap-2.5">
          <span className="text-[#868f97] uppercase text-[12px] tracking-[0.08em]">
            Access
          </span>
          <span className="text-white font-semibold">Read-Only · No Wallet Required</span>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 2 · THE PROBLEM (Whale PnL vs. Copier Reality)
   ============================================================================ */
const SlideProblem = React.memo(function SlideProblem() {
  const faults = [
    {
      code: 'FAULT 01',
      title: 'Latency destroys the entry',
      detail:
        'By the time a copy-trade alert fires (2s–60s late), the token has already spiked past the whale’s entry price.',
      status: 'LATE FILL',
    },
    {
      code: 'FAULT 02',
      title: 'Thin pools punish followers',
      detail:
        'When a whale buys into a shallow Solana DEX pool, you buy right after them at steep slippage and price impact.',
      status: 'HIGH SLIPPAGE',
    },
    {
      code: 'FAULT 03',
      title: 'Exit liquidity traps',
      detail:
        'Many leaderboard wallets snipe launches and dump seconds later — turning their followers into exit liquidity.',
      status: 'TOXIC TRAP',
    },
  ];

  const realityGap = [
    {
      step: 'T + 0.0s',
      actor: 'Whale buys first',
      note: 'Enters thin Solana pool at base price',
      badge: 'GREEN PNL',
      tone: 'emerald' as const,
    },
    {
      step: 'T + 5.0s',
      actor: 'Copy alert fires',
      note: 'Price has already jumped on-chain',
      badge: 'DRIFT',
      tone: 'amber' as const,
    },
    {
      step: 'T + 10.0s',
      actor: 'Copier (Krill) fills late',
      note: 'Pays worse entry + AMM price impact',
      badge: 'SLIPPAGE',
      tone: 'rose' as const,
    },
    {
      step: 'T + 45.0s',
      actor: 'Whale sells into volume',
      note: 'Whale locks profit while copier is underwater',
      badge: 'NET LOSS',
      tone: 'rose' as const,
    },
  ];

  return (
    <div className="relative w-full h-full px-[110px] pt-[122px] pb-[106px] grid grid-cols-[1.06fr_0.94fr] gap-[64px] items-center">
      {/* Left: Problem Statement + Fault Table */}
      <div className="flex flex-col justify-between h-full max-h-[760px]">
        <div>
          <div
            style={{ '--d': 0.04, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
            className="pitch-stagger text-[16px] font-semibold uppercase tracking-[0.14em] text-[#ff9d5c] mb-4"
          >
            01 // THE PROBLEM
          </div>
          <h2
            style={{ '--d': 0.12 } as React.CSSProperties}
            className="pitch-stagger text-[68px] font-bold leading-[1.0] tracking-[-0.045em] text-white"
          >
            Whale PnL is a mirage.
            <br />
            <span className="text-[#ff9d5c]">Copiers pay the bill.</span>
          </h2>
          <p
            style={{ '--d': 0.2 } as React.CSSProperties}
            className="pitch-stagger mt-5 text-[23px] leading-[1.42] text-[#a6a09a] max-w-[760px]"
          >
            Wallet trackers show what a whale made — never what{' '}
            <span className="text-white font-semibold">you would actually make</span>{' '}
            copying them a few seconds later.
          </p>
        </div>

        <div
          style={{ '--d': 0.28 } as React.CSSProperties}
          className="pitch-stagger border border-white/[0.14] bg-[#0b0b0b] divide-y divide-white/[0.11]"
        >
          {faults.map((f) => (
            <div key={f.code} className="px-6 py-5 flex items-center justify-between gap-6">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span
                    style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                    className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#e06c75]"
                  >
                    {f.code}
                  </span>
                  <span className="text-[22px] font-bold tracking-[-0.02em] text-white">
                    {f.title}
                  </span>
                </div>
                <p className="mt-1 text-[17px] text-[#a6a09a] leading-[1.35]">{f.detail}</p>
              </div>
              <span
                style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                className="shrink-0 px-3 py-1 border border-[#e06c75]/40 bg-[#e06c75]/[0.1] text-[12px] font-semibold uppercase tracking-[0.08em] text-[#fb7185]"
              >
                {f.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Chronological Copy-Trade Decay Rack */}
      <div
        style={{ '--d': 0.22 } as React.CSSProperties}
        className="pitch-stagger border border-white/[0.14] bg-[#0b0b0b] flex flex-col justify-between h-full max-h-[760px]"
      >
        <div className="px-6 py-4 border-b border-white/[0.11] bg-[#131313] flex items-center justify-between">
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[#a6a09a]"
          >
            WHY BLIND COPY-TRADING FAILS
          </span>
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#fb7185]"
          >
            <TrendingDown className="w-4 h-4" />
            ALPHA DECAY
          </span>
        </div>

        <div className="p-6 flex-1 flex flex-col justify-between">
          {realityGap.map((item, idx) => {
            const badgeStyle =
              item.tone === 'emerald'
                ? 'border-[#4ebe96]/40 bg-[#4ebe96]/10 text-[#4ebe96]'
                : item.tone === 'amber'
                ? 'border-[#ff9d5c]/40 bg-[#ff9d5c]/10 text-[#ff9d5c]'
                : 'border-[#e06c75]/40 bg-[#e06c75]/10 text-[#fb7185]';

            return (
              <React.Fragment key={item.step}>
                <div
                  style={{ '--d': 0.28 + idx * 0.06 } as React.CSSProperties}
                  className="pitch-stagger border border-white/[0.12] bg-[#131313] px-5 py-4.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                      className="px-3 py-1.5 border border-white/[0.12] bg-[#0b0b0b] text-[14px] font-bold text-[#ff9d5c] shrink-0 tabular-nums"
                    >
                      {item.step}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[20px] font-bold text-white leading-tight">
                        {item.actor}
                      </div>
                      <div className="text-[15px] text-[#868f97] mt-0.5 truncate">
                        {item.note}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                    className={`shrink-0 px-2.5 py-1 border text-[11px] font-semibold uppercase tracking-[0.08em] ${badgeStyle}`}
                  >
                    {item.badge}
                  </span>
                </div>

                {idx < realityGap.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto h-4 w-px border-l border-dashed border-[#ff6a2b]/45"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div
          style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
          className="px-6 py-4 border-t border-white/[0.11] bg-[#131313] flex items-center justify-between text-[13px] font-semibold uppercase tracking-[0.1em]"
        >
          <span className="text-[#fb7185]">WHALE PROFIT ≠ COPIER PROFIT</span>
          <span className="text-[#868f97]">RISK MUST BE MODELED FIRST</span>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 3 · WHAT KRILLBILL DOES (Orthogonal Dotted LED Schematic)
   ============================================================================ */
const SlideSolution = React.memo(function SlideSolution({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const pillars = [
    {
      num: '01',
      title: 'Copyability Score',
      body: 'Transparent 0–100 score across latency resilience, pool depth, hold time, and consistency.',
      meta: 'COPYABLE · CAUTION · TOXIC_TRAP',
      icon: Gauge,
      left: 0,
      pinX: 198,
    },
    {
      num: '02',
      title: 'Latency Decay Replay',
      body: 'Simulates every historical trade 2s to 60s late at your exact clip size ($10–$100+) using real OHLCV.',
      meta: 'WHALE PNL VS. KRILL PNL',
      icon: SlidersHorizontal,
      left: 428,
      pinX: 626,
    },
    {
      num: '03',
      title: 'AI Whale Autopsy',
      body: 'Classifies traders (Sniper Shark, Momentum Orca, Exit Liquidity Bait, Deep-Water Whale) on verified math.',
      meta: 'PLAIN-ENGLISH RISK MEMO + Q&A',
      icon: Brain,
      left: 856,
      pinX: 1054,
    },
    {
      num: '04',
      title: 'Krill Shield + Jupiter',
      body: 'Applies max-latency, min-liquidity, and slippage guardrails — verified live against Jupiter Swap quotes.',
      meta: 'EXECUTABLE SAFETY LIMITS',
      icon: ShieldCheck,
      left: 1284,
      pinX: 1482,
    },
  ];

  const busY = 182;

  return (
    <div className="relative w-full h-full px-[120px] pt-[112px] pb-[96px] flex flex-col items-center justify-between">
      <div className="text-center max-w-[1400px]">
        <div
          style={{ '--d': 0.04, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
          className="pitch-stagger text-[16px] font-semibold uppercase tracking-[0.14em] text-[#ff9d5c] mb-3"
        >
          02 // WHAT KRILLBILL DOES
        </div>
        <p
          style={{ '--d': 0.1 } as React.CSSProperties}
          className="pitch-stagger text-[26px] text-[#a6a09a] leading-snug"
        >
          Stop guessing whether a whale&apos;s edge survives copy-trade latency.
        </p>
        <h2
          style={{ '--d': 0.16 } as React.CSSProperties}
          className="pitch-stagger mt-1.5 text-[52px] font-bold leading-[1.06] tracking-[-0.035em] text-white"
        >
          <span className="text-[#ff9d5c]">KrillBill</span> turns raw wallet history into a clear copy-trade verdict.
        </h2>
      </div>

      {/* Exact-Coordinate 1680x540 Schematic Container */}
      <div className="relative w-[1680px] h-[540px] mx-auto">
        <svg
          viewBox="0 0 1680 540"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
          aria-hidden="true"
        >
          {pillars.map((p, idx) => {
            const d = `M 840 128 L 840 ${busY} L ${p.pinX} ${busY} L ${p.pinX} 236`;
            return (
              <g key={p.num}>
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="3"
                  strokeDasharray="3 9"
                  strokeLinecap="square"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#ff6a2b"
                  strokeWidth="3"
                  strokeDasharray="3 9 3 9 3 9 3 168"
                  strokeLinecap="square"
                  style={{ animationDelay: `${idx * 0.25}s` }}
                  className={reducedMotion ? '' : 'pitch-led-flow'}
                />
                <rect x={p.pinX - 4} y={232} width="8" height="8" fill="#ff6a2b" />
              </g>
            );
          })}

          <rect x={836} y={124} width="8" height="8" fill="#ff6a2b" />
          <rect x={836} y={busY - 4} width="8" height="8" fill="#ff6a2b" />
        </svg>

        {/* Master Hub Box */}
        <div
          style={{ left: 570, top: 10, width: 540, height: 118, '--d': 0.22 } as React.CSSProperties}
          className="pitch-stagger-scale absolute z-20 border border-[#ff6a2b]/65 bg-[#140d09] px-7 flex items-center gap-5 shadow-[0_0_48px_-14px_rgba(255,106,43,0.35)]"
        >
          <CornerBrackets size={10} colorClass="border-[#ff6a2b]" />
          <KrillLogo size={52} />
          <div className="min-w-0">
            <div className="text-[28px] font-bold tracking-[-0.03em] text-white leading-none">
              Krill<span className="text-[#ff9d5c]">Bill</span> Terminal
            </div>
            <div
              style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
              className="mt-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#ff9d5c]"
            >
              COINGECKO PRO + JUPITER + AI AUTOPSY
            </div>
          </div>
        </div>

        {/* 4 Equal Feature Bays */}
        {pillars.map((pillar, i) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.num}
              style={{
                left: pillar.left,
                top: 236,
                width: 396,
                height: 294,
                '--d': 0.3 + i * 0.07,
              } as React.CSSProperties}
              className="pitch-stagger absolute z-20 border border-white/[0.13] bg-[#0b0b0b] p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-11 h-11 border border-white/[0.14] bg-[#131313] flex items-center justify-center text-[#ff9d5c]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                    className="text-[18px] text-[#868f97] tabular-nums"
                  >
                    {pillar.num}
                  </span>
                </div>
                <h3 className="text-[26px] font-bold tracking-[-0.025em] text-white leading-tight">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-[18px] text-[#a6a09a] leading-[1.42]">
                  {pillar.body}
                </p>
              </div>
              <div
                style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                className="pt-4 border-t border-white/[0.08] text-[12px] font-semibold uppercase tracking-[0.06em] text-[#ff9d5c]"
              >
                {pillar.meta}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 4 · HOW TO USE IT (4 Easy Steps + App Tab Map)
   ============================================================================ */
const SlideHowToUse = React.memo(function SlideHowToUse() {
  const steps = [
    {
      num: 'STEP 01',
      title: 'Pick or paste a wallet',
      body: 'Open /app and click any live trending Solana whale from CoinGecko — or paste any Solana address. Read-only, zero wallet connect needed.',
      pill: 'Discover Directory',
      icon: Compass,
    },
    {
      num: 'STEP 02',
      title: 'Set delay & trade size',
      body: 'Adjust your realistic copy delay (2s–60s) and clip size ($10–$100) to compare the whale’s PnL curve against your simulated Krill PnL.',
      pill: 'Overview Tab',
      icon: SlidersHorizontal,
    },
    {
      num: 'STEP 03',
      title: 'Run Autopsy & Shield',
      body: 'Read the AI trader archetype (e.g. Sniper Shark or Deep-Water Whale) and click Apply Krill Shield to block thin-pool & high-slippage trades.',
      pill: 'AI Autopsy + Forensics',
      icon: Brain,
    },
    {
      num: 'STEP 04',
      title: 'Check live Jupiter quote',
      body: 'Inspect the whale’s open holdings, fetch a live Jupiter Swap v1 quote with price-impact checks, and open Jupiter only if it passes.',
      pill: 'Jupiter Guard Tab',
      icon: Zap,
    },
  ];

  const archetypes = [
    {
      label: 'Deep-Water Whale',
      desc: 'Liquid pools & patient holds — best candidate to copy',
      badge: 'COPYABLE',
      color: 'text-[#4ebe96] border-[#4ebe96]/40 bg-[#4ebe96]/10',
      icon: <MoeWhaleIcon size={28} framed={false} />,
    },
    {
      label: 'Sniper Shark',
      desc: 'Sub-minute flips — latency kills copier returns',
      badge: 'CAUTION / TRAP',
      color: 'text-[#ff9d5c] border-[#ff9d5c]/40 bg-[#ff9d5c]/10',
      icon: <MoeSharkIcon size={28} framed={false} />,
    },
    {
      label: 'Krill Shield Active',
      desc: 'Auto-filters shallow pools & caps max slippage bps',
      badge: 'PROTECTED',
      color: 'text-[#479ffa] border-[#479ffa]/40 bg-[#479ffa]/10',
      icon: <MoeTurtleIcon size={28} framed={false} />,
    },
  ];

  return (
    <div className="relative w-full h-full px-[110px] pt-[110px] pb-[96px] flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-end justify-between gap-8">
        <div>
          <div
            style={{ '--d': 0.04, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
            className="pitch-stagger text-[16px] font-semibold uppercase tracking-[0.14em] text-[#ff9d5c] mb-2.5"
          >
            03 // HOW TO USE KRILLBILL
          </div>
          <h2
            style={{ '--d': 0.1 } as React.CSSProperties}
            className="pitch-stagger text-[58px] font-bold leading-[1.02] tracking-[-0.04em] text-white"
          >
            From wallet address to{' '}
            <span className="text-[#ff9d5c]">safe execution in 4 steps.</span>
          </h2>
        </div>

        <div
          style={{ '--d': 0.16, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
          className="pitch-stagger px-4 py-2 border border-[#4ebe96]/40 bg-[#081510] text-[13px] font-semibold uppercase tracking-[0.1em] text-[#4ebe96] inline-flex items-center gap-2 shrink-0"
        >
          <Wallet className="w-4 h-4" />
          NO WALLET CONNECTION NEEDED TO AUDIT
        </div>
      </div>

      {/* 4-Step Horizontal Flow Grid */}
      <div className="grid grid-cols-4 gap-6">
        {steps.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={s.num}
              style={{ '--d': 0.18 + idx * 0.07 } as React.CSSProperties}
              className="pitch-stagger relative border border-white/[0.14] bg-[#0b0b0b] p-7 flex flex-col justify-between min-h-[340px]"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span
                    style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                    className="px-2.5 py-1 border border-[#ff6a2b]/45 bg-[#1a0f0a] text-[13px] font-bold text-[#ff9d5c]"
                  >
                    {s.num}
                  </span>
                  <div className="w-10 h-10 border border-white/[0.12] bg-[#131313] flex items-center justify-center text-white">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <h3 className="text-[25px] font-bold tracking-[-0.025em] text-white leading-tight">
                  {s.title}
                </h3>
                <p className="mt-3 text-[17px] text-[#a6a09a] leading-[1.45]">
                  {s.body}
                </p>
              </div>

              <div className="pt-4 mt-5 border-t border-white/[0.08] flex items-center justify-between">
                <span
                  style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                  className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#cccccc]"
                >
                  {s.pill}
                </span>
                <Check className="w-4 h-4 text-[#4ebe96]" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom: 3 Trader Archetypes / Quick Reference Strip */}
      <div
        style={{ '--d': 0.44 } as React.CSSProperties}
        className="pitch-stagger grid grid-cols-3 divide-x divide-white/[0.11] border border-white/[0.12] bg-[#0b0b0b]"
      >
        {archetypes.map((a) => (
          <div key={a.label} className="px-6 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 border border-white/[0.12] bg-[#131313] flex items-center justify-center shrink-0">
                {a.icon}
              </div>
              <div className="min-w-0">
                <div className="text-[19px] font-bold text-white leading-tight">
                  {a.label}
                </div>
                <div className="text-[14px] text-[#868f97] mt-0.5 truncate">
                  {a.desc}
                </div>
              </div>
            </div>
            <span
              style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
              className={`shrink-0 px-2.5 py-1 border text-[11px] font-semibold uppercase tracking-[0.08em] ${a.color}`}
            >
              {a.badge}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 5 · ARCHITECTURE & LIVE DATA (3-Zone Orthogonal PCB Schematic)
   ============================================================================ */
const SlideArchitecture = React.memo(function SlideArchitecture({
  topWhale,
  reducedMotion,
}: {
  topWhale: WhaleCandidate | null;
  reducedMotion: boolean;
}) {
  const leftNodes = [
    {
      name: 'CoinGecko Trending & Top Traders',
      sub: '/trending_pools · /top_traders',
      icon: Compass,
      top: 14,
      pinY: 60,
      coreY: 176,
      midX: 530,
    },
    {
      name: 'CoinGecko Wallet Trades & Balances',
      sub: '/wallets/{w}/trades · /balances',
      icon: Database,
      top: 134,
      pinY: 180,
      coreY: 218,
      midX: 460,
    },
    {
      name: 'CoinGecko OHLCV & Multi-Pools',
      sub: '1m candles · batch pool reserves',
      icon: Activity,
      top: 254,
      pinY: 300,
      coreY: 262,
      midX: 460,
    },
    {
      name: 'Jupiter Swap v1 Quote API',
      sub: 'Live outAmount · priceImpactPct',
      icon: Zap,
      top: 374,
      pinY: 420,
      coreY: 304,
      midX: 530,
    },
  ];

  const rightNodes = [
    { route: 'Copyability Score', desc: '0–100 verdict & breakdown', top: 10, pinY: 48, coreY: 160, midX: 1150 },
    { route: 'Decay Curve', desc: 'Whale vs. Krill 2s–60s', top: 106, pinY: 144, coreY: 200, midX: 1190 },
    { route: 'Trade Forensics', desc: 'Per-trade drift & slippage', top: 202, pinY: 240, coreY: 240, midX: 1165 },
    { route: 'AI Whale Autopsy', desc: 'Archetype memo + Q&A', top: 298, pinY: 336, coreY: 280, midX: 1190 },
    { route: 'Krill Shield', desc: 'Live Jupiter swap guard', top: 394, pinY: 432, coreY: 320, midX: 1150 },
  ];

  return (
    <div className="relative w-full h-full px-[120px] pt-[106px] pb-[92px] flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-end justify-between gap-6">
        <div>
          <div
            style={{ '--d': 0.04, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
            className="pitch-stagger text-[16px] font-semibold uppercase tracking-[0.14em] text-[#ff9d5c] mb-2.5"
          >
            04 // REAL NUMBERS ONLY
          </div>
          <h2
            style={{ '--d': 0.1 } as React.CSSProperties}
            className="pitch-stagger text-[56px] font-bold leading-[1.02] tracking-[-0.04em] text-white"
          >
            Deterministic math in.{' '}
            <span className="text-[#ff9d5c]">Verified guardrails out.</span>
          </h2>
        </div>

        {/* Live CoinGecko Whale Pill (hydrated from /api/discover when available) */}
        {topWhale && (
          <div
            style={{ '--d': 0.16, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
            className="pitch-stagger px-4 py-2.5 border border-white/[0.14] bg-[#0b0b0b] flex items-center gap-4 text-[13px] tabular-nums shrink-0"
          >
            <span className="inline-flex items-center gap-2 text-[#4ebe96] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#4ebe96]" />
              LIVE WHALE
            </span>
            <span className="text-white font-semibold">
              {formatShortAddr(topWhale.address)}
            </span>
            <span className="text-[#868f97]">${topWhale.tokenSymbol}</span>
            <span className="text-[#4ebe96] font-bold">
              {formatCompactUsd(topWhale.realizedPnlUsd)} PnL
            </span>
          </div>
        )}
      </div>

      {/* Exact-Coordinate 1680x480 3-Zone Orthogonal PCB Schematic */}
      <div className="relative w-[1680px] h-[480px] mx-auto">
        <svg
          viewBox="0 0 1680 480"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
          aria-hidden="true"
        >
          {leftNodes.map((n, i) => {
            const d = `M 380 ${n.pinY} L ${n.midX} ${n.pinY} L ${n.midX} ${n.coreY} L 650 ${n.coreY}`;
            return (
              <g key={n.name}>
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="3"
                  strokeDasharray="3 9"
                  strokeLinecap="square"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#ff6a2b"
                  strokeWidth="3"
                  strokeDasharray="3 9 3 9 3 9 3 168"
                  strokeLinecap="square"
                  style={{ animationDelay: `${i * 0.22}s` }}
                  className={reducedMotion ? '' : 'pitch-led-flow'}
                />
                <rect x={376} y={n.pinY - 4} width="8" height="8" fill="#ff6a2b" />
                <rect x={646} y={n.coreY - 4} width="8" height="8" fill="#ff6a2b" />
              </g>
            );
          })}

          {rightNodes.map((n, i) => {
            const d =
              n.coreY === n.pinY
                ? `M 1030 ${n.coreY} L 1300 ${n.pinY}`
                : `M 1030 ${n.coreY} L ${n.midX} ${n.coreY} L ${n.midX} ${n.pinY} L 1300 ${n.pinY}`;
            return (
              <g key={n.route}>
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="3"
                  strokeDasharray="3 9"
                  strokeLinecap="square"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#4ebe96"
                  strokeWidth="3"
                  strokeDasharray="3 9 3 9 3 9 3 168"
                  strokeLinecap="square"
                  style={{ animationDelay: `${0.4 + i * 0.18}s` }}
                  className={reducedMotion ? '' : 'pitch-led-flow'}
                />
                <rect x={1026} y={n.coreY - 4} width="8" height="8" fill="#4ebe96" />
                <rect x={1296} y={n.pinY - 4} width="8" height="8" fill="#4ebe96" />
              </g>
            );
          })}
        </svg>

        {/* Left Column: 4 Live Upstream APIs */}
        {leftNodes.map((node, i) => {
          const Icon = node.icon;
          return (
            <div
              key={node.name}
              style={{
                left: 0,
                top: node.top,
                width: 380,
                height: 92,
                '--d': 0.16 + i * 0.05,
              } as React.CSSProperties}
              className="pitch-stagger absolute z-20 border border-white/[0.14] bg-[#0b0b0b] px-5 flex items-center gap-4"
            >
              <div className="w-10 h-10 border border-white/[0.12] bg-[#131313] flex items-center justify-center text-[#ff9d5c] shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[17px] font-bold text-white leading-tight truncate">
                  {node.name}
                </div>
                <div
                  style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                  className="text-[13px] text-[#868f97] mt-1 truncate"
                >
                  {node.sub}
                </div>
              </div>
            </div>
          );
        })}

        {/* Center Core */}
        <div
          style={{ left: 650, top: 120, width: 380, height: 240, '--d': 0.24 } as React.CSSProperties}
          className="pitch-stagger-scale absolute z-20 border border-[#ff6a2b]/65 bg-[#140d09] p-6 shadow-[0_0_56px_-12px_rgba(255,106,43,0.3)] flex flex-col items-center justify-center text-center"
        >
          <CornerBrackets size={10} colorClass="border-[#ff6a2b]" />
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="absolute -top-3.5 left-4 px-2.5 py-0.5 border border-white/[0.18] bg-[#0b0b0b] text-[11px] font-semibold uppercase tracking-[0.1em] text-white"
          >
            SERVER-SIDE ONLY
          </span>
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="absolute -top-3.5 right-4 px-2.5 py-0.5 border border-[#4ebe96]/40 bg-[#081510] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4ebe96] inline-flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ebe96]" />
            CACHED
          </span>

          <KrillLogo size={64} />
          <div className="text-[28px] font-bold tracking-[-0.03em] text-white mt-3 leading-none">
            KrillBill Core
          </div>
          <div
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="mt-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#ff9d5c]"
          >
            Replay · Score · Guard
          </div>
        </div>

        {/* Right Column: 5 Deterministic Outputs */}
        {rightNodes.map((node, i) => (
          <div
            key={node.route}
            style={{
              left: 1300,
              top: node.top,
              width: 380,
              height: 76,
              '--d': 0.3 + i * 0.05,
            } as React.CSSProperties}
            className="pitch-stagger absolute z-20 border border-white/[0.14] bg-[#0b0b0b] px-5 flex items-center justify-between gap-4"
          >
            <span className="text-[18px] font-bold text-[#4ebe96]">
              {node.route}
            </span>
            <span className="text-[14px] text-[#a6a09a] text-right">{node.desc}</span>
          </div>
        ))}
      </div>

      {/* Bottom 3-Column Spec Strip */}
      <div
        style={{ '--d': 0.45 } as React.CSSProperties}
        className="pitch-stagger grid grid-cols-3 divide-x divide-white/[0.11] border border-white/[0.11] bg-[#0b0b0b]"
      >
        {[
          {
            idx: '01',
            title: 'Zero fabricated numbers',
            desc: 'All PnL, latency drift, and slippage are computed deterministically from CoinGecko Pro + Jupiter.',
          },
          {
            idx: '02',
            title: 'AI grounded on JSON',
            desc: 'DeepSeek / OpenRouter only explains verified metrics and generates structured Krill Shield rules.',
          },
          {
            idx: '03',
            title: 'Rate-limit & key safe',
            desc: 'All API calls run server-side with TTL caching and multi-pool batching; keys never touch the browser.',
          },
        ].map((item) => (
          <div key={item.idx} className="px-6 py-5 flex items-start gap-4">
            <span
              style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
              className="text-[20px] font-bold text-[#ff9d5c] tabular-nums"
            >
              {item.idx}
            </span>
            <div>
              <div className="text-[18px] font-bold text-white">{item.title}</div>
              <div className="text-[15px] text-[#a6a09a] mt-1 leading-[1.38]">{item.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 6 · CLOSING CTA
   ============================================================================ */
const SlideClosing = React.memo(function SlideClosing() {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center px-[120px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[130px] left-1/2 -translate-x-1/2 w-[780px] h-[380px] bg-[radial-gradient(ellipse_at_center,rgba(255,106,43,0.16)_0%,transparent_70%)]"
      />

      {/* Calibrated KrillLogo Reticle */}
      <div
        style={{ '--d': 0.05 } as React.CSSProperties}
        className="pitch-stagger-scale relative w-[196px] h-[196px] border border-white/[0.14] bg-[#0b0b0b] flex items-center justify-center mb-8"
      >
        <CornerBrackets size={14} colorClass="border-[#ff6a2b]" />
        <KrillLogo size={120} />
      </div>

      {/* Headline */}
      <h2
        style={{ '--d': 0.14 } as React.CSSProperties}
        className="pitch-stagger text-[72px] font-bold leading-[1.02] tracking-[-0.045em] text-center text-white"
      >
        Check the wallet
        <br />
        <span className="text-[#ff9d5c]">before you copy the trade.</span>
      </h2>

      <p
        style={{ '--d': 0.22 } as React.CSSProperties}
        className="pitch-stagger mt-5 text-[22px] text-[#a6a09a] text-center max-w-[820px]"
      >
        Read-only Solana whale forensics — paste any address or test a live trending whale in one click.
      </p>

      {/* Bottom Action Bar */}
      <div
        style={{ '--d': 0.3 } as React.CSSProperties}
        className="pitch-stagger mt-10 w-full max-w-[1220px] border border-white/[0.14] bg-[#0b0b0b] p-7 flex items-center justify-between gap-8"
      >
        <div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#4ebe96]" />
            <span className="text-[23px] font-bold text-white">
              KrillBill · Copy-Trade Reality Check for Solana
            </span>
          </div>
          <p className="mt-1.5 text-[17px] text-[#a6a09a]">
            Built for Superteam Earn — Long Tail: Trading &amp; Financial Markets with CoinGecko Data
          </p>
          <div
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="mt-3.5 flex flex-wrap items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em]"
          >
            <span className="px-2.5 py-1 border border-white/[0.1] bg-[#131313] text-white">
              CoinGecko Pro API
            </span>
            <span className="px-2.5 py-1 border border-white/[0.1] bg-[#131313] text-white">
              Jupiter Swap v1
            </span>
            <span className="px-2.5 py-1 border border-white/[0.1] bg-[#131313] text-white">
              Solana Wallet Adapter
            </span>
            <span className="px-2.5 py-1 border border-white/[0.1] bg-[#131313] text-white">
              AI Whale Autopsy
            </span>
          </div>
        </div>

        <div data-no-slide-nav className="flex items-center gap-3.5 shrink-0">
          <Link
            href="/app"
            className="px-7 py-4 bg-[#fffaf2] text-[#161210] hover:bg-white text-[16px] font-semibold inline-flex items-center gap-2.5 transition-colors"
          >
            <span>Open App</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            href="/app?demo=1"
            className="px-6 py-4 border border-[#ff6a2b]/55 bg-[#1a0f0a] text-[#ff9d5c] hover:bg-[#27150d] text-[16px] font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Table2 className="w-5 h-5" />
            <span>Try Sample Wallet</span>
          </Link>
          <Link
            href="/"
            className="px-5 py-4 border border-white/[0.16] bg-[#131313] text-[#cccccc] hover:text-white hover:border-white/[0.35] text-[16px] font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-[#ff9d5c]" />
            <span>Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
});
