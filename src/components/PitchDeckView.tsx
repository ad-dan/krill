'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gauge,
  Home,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  StickyNote,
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
    title: 'Opening: KrillBill on Solana',
    script:
      'KrillBill lets you check a Solana wallet before you copy its trades. Paste any address and it replays those trades a few seconds late using live CoinGecko Pro and Jupiter data.',
  },
  2: {
    title: 'The problem: whale profit vs. copier profit',
    script:
      'A profitable Solana wallet on a leaderboard rarely gives copiers the same return. By the time your alert fires, the price has moved, small pools add heavy slippage, and some traders sell right into their followers.',
  },
  3: {
    title: 'What KrillBill does',
    script:
      'KrillBill rates every wallet from 0 to 100, replays past trades 2 to 60 seconds late at your trade size, adds a plain-English AI trader profile from the verified numbers, and builds Krill Shield limits you can check on Jupiter.',
  },
  4: {
    title: 'How to use it in four steps',
    script:
      'You do not need an account or a connected wallet to run a check. Pick a trending whale or paste an address, adjust your delay and trade size, turn on Krill Shield, and check a live Jupiter quote before you buy.',
  },
  5: {
    title: 'Where the numbers come from',
    script:
      'Every profit number, minute-by-minute price move, pool size, and swap quote comes from CoinGecko Pro and Jupiter. The AI never makes up a number. It only explains the numbers already computed on the server.',
  },
  6: {
    title: 'Closing: check before you copy',
    script:
      'Check the wallet before you copy the trade. Open the app or load a sample wallet in one click.',
  },
};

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
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('slide');
    if (raw) {
      setSlide(clampSlide(Number.parseInt(raw, 10)));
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

  const isFlareSlide = slide === 1 || slide === 6;
  const noteInfo = SLIDE_NOTES[slide] ?? SLIDE_NOTES[1];

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-black text-[#f8f8f5] select-none">
      {/* Scaled 1920x1080 KrillBill Presentation Stage */}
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
        className="absolute origin-center p-[26px] bg-black cursor-pointer will-change-transform"
      >
        {/* Rounded KrillBill Slab Frame */}
        <div
          className={`relative w-full h-full rounded-[28px] overflow-hidden border border-[#ffd9a8]/[0.12] shadow-[0_32px_90px_rgba(0,0,0,0.85)] transition-colors duration-500 ${
            isFlareSlide ? 'kb-pitch-flare' : 'kb-pitch-ambient'
          }`}
        >
          {/* Halftone overlay on Hero & Closing Flare Slabs */}
          {isFlareSlide && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 kb-pitch-halftone opacity-75 mix-blend-overlay"
            />
          )}

          {/* Top Navigation Bar (KrillBill Pill Chrome) */}
          <header className="absolute top-[36px] left-[52px] right-[52px] z-30 flex items-center justify-between">
            <div data-no-slide-nav className="flex items-center gap-3.5">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#0d0908]/75 border border-white/[0.1] backdrop-blur-md hover:border-[#ff9d5c]/45 transition-colors"
              >
                <KrillLogo size={24} />
                <span className="text-[17px] font-semibold tracking-[-0.025em] text-white">
                  Krill<span className="text-[#ff9d5c]">Bill</span>
                </span>
              </Link>
              <span className="px-3.5 py-1.5 rounded-full bg-[#131313]/75 border border-white/[0.08] text-[13px] font-medium text-[#a6a09a] backdrop-blur-md">
                Pitch Deck
              </span>
            </div>

            <div data-no-slide-nav className="flex items-center gap-2.5">
              {autoAdvance && (
                <span
                  style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#ff9d5c]/45 bg-[#1a0e09]/90 text-[12px] font-medium text-[#ff9d5c] tabular-nums"
                >
                  <span className="w-2 h-2 rounded-full bg-[#ff6a2b] animate-pulse" />
                  Auto · 10s
                </span>
              )}

              <button
                type="button"
                onClick={() => setNotesOpen((o) => !o)}
                className={`px-4 py-2 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-colors cursor-pointer ${
                  notesOpen
                    ? 'border-[#ff9d5c]/55 bg-[#22120b]/90 text-[#ffd9a8]'
                    : 'border-white/[0.12] bg-[#0d0908]/70 text-[#cccccc] hover:text-white hover:border-white/[0.28]'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5 text-[#ff9d5c]" />
                <span>Notes</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoAdvance((a) => !a)}
                className={`px-4 py-2 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-colors cursor-pointer ${
                  autoAdvance
                    ? 'border-[#ff9d5c]/55 bg-[#22120b]/90 text-[#ffd9a8]'
                    : 'border-white/[0.12] bg-[#0d0908]/70 text-[#cccccc] hover:text-white hover:border-white/[0.28]'
                }`}
              >
                {autoAdvance ? (
                  <Pause className="w-3.5 h-3.5 text-[#ff9d5c]" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-[#ff9d5c]" />
                )}
                <span>Auto</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="px-4 py-2 rounded-full border border-white/[0.12] bg-[#0d0908]/70 text-[#cccccc] hover:text-white hover:border-white/[0.28] text-[13px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>

              <Link
                href="/"
                className="px-4 py-2 rounded-full border border-white/[0.12] bg-[#0d0908]/70 text-[#cccccc] hover:text-white hover:border-white/[0.28] text-[13px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </Link>

              <Link
                href="/app"
                className="px-5 py-2 rounded-full bg-[#fffaf2] text-[#161210] hover:bg-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-colors"
              >
                <span>Open app</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </header>

          {/* Active Slide Content */}
          <div key={slide} className="relative z-10 w-full h-full">
            {slide === 1 && (
              <SlideHero
                liveWhales={liveWhales}
                poolCount={poolCount}
              />
            )}
            {slide === 2 && <SlideProblem />}
            {slide === 3 && <SlideSolution />}
            {slide === 4 && <SlideHowToUse />}
            {slide === 5 && (
              <SlidePipeline
                topWhale={liveWhales[0] ?? null}
                reducedMotion={reducedMotion}
              />
            )}
            {slide === 6 && <SlideClosing />}
          </div>

          {/* Bottom Navigation Bar */}
          <footer className="absolute bottom-[34px] left-[52px] right-[52px] z-30 flex items-center justify-between">
            {/* Left: Keyboard Hint + CoinGecko Attribution */}
            <div className="flex items-center gap-4 text-[13.5px] text-[#a6a09a]">
              <span className="px-3.5 py-1.5 rounded-full bg-[#0d0908]/70 border border-white/[0.08] backdrop-blur-md">
                ← → or Space to move · 1-6 jump · N notes · F fullscreen
              </span>
              <span
                data-no-slide-nav
                className="px-3.5 py-1.5 rounded-full bg-[#0d0908]/70 border border-white/[0.08] backdrop-blur-md"
              >
                Market &amp; onchain data powered by{' '}
                <a
                  href="https://www.coingecko.com/en/api"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#ffd9a8] hover:text-white underline decoration-[#ffd9a8]/35 underline-offset-4 transition-colors"
                >
                  CoinGecko API
                </a>
              </span>
            </div>

            {/* Right: Expanding Amber Pill Dots + Prev/Next + Counter */}
            <div data-no-slide-nav className="flex items-center gap-4">
              <div
                className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0d0908]/75 border border-white/[0.1] backdrop-blur-md"
                aria-label="Slide selector"
              >
                {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
                  const target = idx + 1;
                  const active = target === slide;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => goToSlide(target)}
                      aria-label={`Go to slide ${target}`}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        active
                          ? 'w-7 bg-[#ff9d5c]'
                          : 'w-2 bg-white/25 hover:bg-white/55'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center rounded-full bg-[#0d0908]/75 border border-white/[0.1] backdrop-blur-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => goToSlide(slide - 1)}
                  disabled={slide <= 1}
                  aria-label="Previous slide"
                  className="px-4 py-2 text-[13px] font-medium text-[#cccccc] hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <div className="w-px h-4 bg-white/[0.12]" />
                <button
                  type="button"
                  onClick={() => goToSlide(slide + 1)}
                  disabled={slide >= TOTAL_SLIDES}
                  aria-label="Next slide"
                  className="px-4 py-2 text-[13px] font-medium text-[#cccccc] hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div
                style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                className="px-3.5 py-2 rounded-full bg-[#0d0908]/75 border border-white/[0.1] text-[14px] tabular-nums backdrop-blur-md"
              >
                <span className="text-white font-semibold">{slide}</span>
                <span className="text-[#868f97]"> / {TOTAL_SLIDES}</span>
              </div>
            </div>
          </footer>

          {/* Subtle Bottom Progress Line */}
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/[0.05] z-30">
            <div
              style={{ transform: `scaleX(${slide / TOTAL_SLIDES})` }}
              className="h-full w-full bg-gradient-to-r from-[#ff6a2b] via-[#ff9d5c] to-[#ffd9a8] origin-left transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          </div>
        </div>
      </div>

      {/* Floating Glass Speaker Notes Drawer */}
      {notesOpen && (
        <div
          data-no-slide-nav
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(920px,92vw)] rounded-[20px] border border-[#ffd9a8]/20 bg-[#120d0b]/95 backdrop-blur-xl p-6 shadow-[0_24px_64px_rgba(0,0,0,0.8)]"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-full bg-[#ff6a2b]/15 border border-[#ff9d5c]/30 text-[12px] font-medium text-[#ff9d5c] tabular-nums">
                Slide {slide} of {TOTAL_SLIDES}
              </span>
              <span className="text-[14px] font-semibold text-white">
                {noteInfo.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              aria-label="Close speaker notes"
              className="w-8 h-8 rounded-full border border-white/[0.12] bg-white/[0.04] text-[#a6a09a] hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-3 text-[15px] leading-[1.6] text-[#f8f8f5]/90">
            {noteInfo.script}
          </p>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   SLIDE 1 · HERO (KrillBill Ember Flare Horizon Slab)
   ============================================================================ */
const SlideHero = React.memo(function SlideHero({
  liveWhales,
  poolCount,
}: {
  liveWhales: WhaleCandidate[];
  poolCount: number | null;
}) {
  const leadWhale = liveWhales[0] ?? null;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center px-[120px] text-center">
      {/* Live Status Pill */}
      <div
        style={{ '--d': 0.04 } as React.CSSProperties}
        className="pitch-stagger inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#120d0b]/80 border border-[#ffd9a8]/25 backdrop-blur-md mb-8"
      >
        <span className="w-2 h-2 rounded-full bg-[#34d399] shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
        <span className="text-[14px] font-medium text-[#ffd9a8]">
          Copy-trade checker for Solana
        </span>
      </div>

      {/* Floating KrillLogo Medallion */}
      <div
        style={{ '--d': 0.1 } as React.CSSProperties}
        className="pitch-stagger-scale mb-7 p-4 rounded-[28px] bg-[#120d0b]/75 border border-[#ffd9a8]/25 shadow-[0_24px_64px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,245,230,0.18)] backdrop-blur-md"
      >
        <KrillLogo size={96} />
      </div>

      {/* Editorial Headline */}
      <h1
        style={{ '--d': 0.16 } as React.CSSProperties}
        className="pitch-stagger max-w-[1280px] text-[82px] font-medium leading-[1.03] tracking-[-0.045em] text-[#f8f8f5]"
      >
        Copying a whale?{' '}
        <span className="text-[#f8f8f5]/72">
          See what you&apos;d actually make.
        </span>
      </h1>

      {/* Plain-English Copy */}
      <p
        style={{ '--d': 0.24 } as React.CSSProperties}
        className="pitch-stagger mt-6 max-w-[820px] text-[24px] leading-[1.5] text-[#f8f8f5]/82 font-normal"
      >
        Paste a Solana wallet and replay its trades a few seconds late. See how
        price moves and pool slippage cut into returns, read an AI trader
        profile, and check live Jupiter quotes with CoinGecko Pro data.
      </p>

      {/* Glassmorphic Hero Summary Bar (Live CoinGecko Preview) */}
      <div
        style={{ '--d': 0.32 } as React.CSSProperties}
        className="pitch-stagger mt-11 rounded-[22px] bg-[#120d0b]/85 border border-[#ffd9a8]/22 backdrop-blur-xl px-8 py-5 shadow-[0_24px_64px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,245,230,0.14)] flex items-center gap-8"
      >
        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-full bg-[#34d399]/15 border border-[#34d399]/35 flex items-center justify-center text-[#34d399]">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[12px] text-[#a6a09a] font-medium">Live Solana feed</div>
            <div className="text-[16px] font-semibold text-white tabular-nums">
              {poolCount
                ? `${poolCount} trending pools indexed`
                : 'CoinGecko Pro onchain data'}
            </div>
          </div>
        </div>

        <div className="w-px h-10 bg-white/[0.1]" />

        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-full bg-[#ff9d5c]/15 border border-[#ff9d5c]/35 flex items-center justify-center text-[#ff9d5c]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[12px] text-[#a6a09a] font-medium">Real numbers only</div>
            <div className="text-[16px] font-semibold text-white">
              CoinGecko &amp; Jupiter math
            </div>
          </div>
        </div>

        <div className="w-px h-10 bg-white/[0.1]" />

        <div className="flex items-center gap-3 text-left">
          <div className="w-10 h-10 rounded-full bg-[#479ffa]/15 border border-[#479ffa]/35 flex items-center justify-center text-[#479ffa]">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[12px] text-[#a6a09a] font-medium">
              {leadWhale ? `Top trending ($${leadWhale.tokenSymbol})` : 'Read-only access'}
            </div>
            <div
              style={{ fontFamily: leadWhale ? 'var(--font-jetbrains-mono)' : undefined }}
              className="text-[16px] font-semibold text-white tabular-nums"
            >
              {leadWhale
                ? `${formatShortAddr(leadWhale.address)} · ${formatCompactUsd(leadWhale.realizedPnlUsd)}`
                : 'No wallet connection needed'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 2 · THE PROBLEM (Curved Equity Decay Visual + Plain-English Cards)
   ============================================================================ */
const SlideProblem = React.memo(function SlideProblem() {
  const reasons = [
    {
      title: 'By the time you buy, the price has moved',
      body: 'Copy-trade alerts arrive 2 to 60 seconds after the whale buys. On fast Solana tokens, that delay eats most of the gain.',
      tag: 'Late fills',
      dot: 'bg-[#ff9d5c]',
    },
    {
      title: 'Small pools punish followers',
      body: 'When a whale buys into a shallow Solana DEX pool, the price jumps right away. Buying after them means paying heavy slippage.',
      tag: 'Pool slippage',
      dot: 'bg-[#fb7185]',
    },
    {
      title: 'Some top traders sell into their copiers',
      body: 'Leaderboard wallets often snipe launches and exit seconds later, leaving anyone who copied them holding the bag.',
      tag: 'Exit liquidity',
      dot: 'bg-[#fb7185]',
    },
  ];

  return (
    <div className="relative w-full h-full px-[104px] pt-[126px] pb-[110px] grid grid-cols-[1.02fr_0.98fr] gap-[56px] items-center">
      {/* Left: Editorial Problem Narrative */}
      <div className="flex flex-col justify-between h-full max-h-[760px]">
        <div>
          <span className="pitch-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ff6a2b]/12 border border-[#ff9d5c]/30 text-[13px] font-medium text-[#ff9d5c] mb-5">
            The problem
          </span>
          <h2
            style={{ '--d': 0.08 } as React.CSSProperties}
            className="pitch-stagger text-[62px] font-medium leading-[1.04] tracking-[-0.045em] text-white"
          >
            A whale&apos;s profit is{' '}
            <span className="text-[#a6a09a]">rarely the profit you get.</span>
          </h2>
          <p
            style={{ '--d': 0.14 } as React.CSSProperties}
            className="pitch-stagger mt-5 text-[21px] leading-[1.5] text-[#a6a09a] max-w-[680px]"
          >
            Wallet trackers show what the whale made. They skip what happens
            when you buy 10 seconds later on a thin Solana pool.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {reasons.map((item, idx) => (
            <div
              key={item.title}
              style={{ '--d': 0.2 + idx * 0.07 } as React.CSSProperties}
              className="pitch-stagger rounded-[18px] bg-[#131313] border border-white/[0.07] px-6 py-5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] flex items-start justify-between gap-5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                  <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-[16px] leading-[1.45] text-[#a6a09a]">
                  {item.body}
                </p>
              </div>
              <span className="shrink-0 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[12px] font-medium text-[#cccccc]">
                {item.tag}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: KrillBill Curved Equity Decay Visual Card */}
      <div
        style={{ '--d': 0.18 } as React.CSSProperties}
        className="pitch-stagger rounded-[24px] bg-[#131313] border border-[#ffd9a8]/14 p-8 shadow-[0_28px_72px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,245,230,0.08)] flex flex-col justify-between h-full max-h-[760px]"
      >
        <div className="flex items-center justify-between pb-5 border-b border-dashed border-[#2a2523]">
          <div className="flex items-center gap-3">
            <MoeWhaleIcon size={34} />
            <div>
              <div className="text-[18px] font-semibold text-white">
                Whale vs. copier return
              </div>
              <div className="text-[13px] text-[#a6a09a]">
                What a 10-second delay does on a small Solana pool
              </div>
            </div>
          </div>
          <span
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
            className="px-3 py-1.5 rounded-full bg-[#fb7185]/12 border border-[#fb7185]/30 text-[12px] font-medium text-[#fb7185]"
          >
            +10s delay
          </span>
        </div>

        {/* Smooth Curved SVG Decay Chart (KrillBill visual signature) */}
        <div className="relative my-6 rounded-[18px] bg-[#0b0b0b] border border-white/[0.06] p-6">
          <div className="flex items-center justify-between mb-4 text-[13px]">
            <div className="flex items-center gap-5">
              <span className="inline-flex items-center gap-2 text-[#34d399] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                Whale fills (T+0s)
              </span>
              <span className="inline-flex items-center gap-2 text-[#fb7185] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#fb7185]" />
                Krill copier (T+10s)
              </span>
            </div>
            <span
              style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
              className="text-[#868f97]"
            >
              Cumulative Return
            </span>
          </div>

          <svg viewBox="0 0 640 280" className="w-full h-[270px]" aria-hidden="true">
            <defs>
              <linearGradient id="whaleFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="krillFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal subtle grid lines */}
            {[45, 105, 165, 225].map((y) => (
              <line
                key={y}
                x1="16"
                y1={y}
                x2="624"
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="4 6"
              />
            ))}

            {/* Zero baseline */}
            <line
              x1="16"
              y1="165"
              x2="624"
              y2="165"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.2"
            />

            {/* Whale area & curve */}
            <path
              d="M 24 165 C 120 140, 210 112, 320 90 C 430 68, 520 56, 616 38 L 616 165 Z"
              fill="url(#whaleFill)"
            />
            <path
              d="M 24 165 C 120 140, 210 112, 320 90 C 430 68, 520 56, 616 38"
              fill="none"
              stroke="#34d399"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Krill area & curve */}
            <path
              d="M 24 165 C 130 176, 230 192, 340 208 C 445 224, 535 236, 616 246 L 616 165 Z"
              fill="url(#krillFill)"
            />
            <path
              d="M 24 165 C 130 176, 230 192, 340 208 C 445 224, 535 236, 616 246"
              fill="none"
              stroke="#fb7185"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="8 6"
            />

            {/* Alpha Decay vertical callout */}
            <line
              x1="540"
              y1="52"
              x2="540"
              y2="236"
              stroke="#ff9d5c"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />
            <circle cx="540" cy="52" r="5" fill="#34d399" />
            <circle cx="540" cy="236" r="5" fill="#fb7185" />
            <rect
              x="444"
              y="128"
              width="176"
              height="32"
              rx="16"
              fill="#1f130d"
              stroke="rgba(255,157,92,0.45)"
            />
            <text
              x="532"
              y="149"
              textAnchor="middle"
              fill="#ffd9a8"
              fontSize="13"
              fontWeight="600"
            >
              Profit lost to delay
            </text>
          </svg>
        </div>

        {/* Bottom Metric Comparison Pills */}
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-[14px] bg-[#0b0b0b] border border-white/[0.06] p-4">
            <div className="text-[12px] text-[#868f97]">Whale entry</div>
            <div className="text-[20px] font-semibold text-[#34d399] mt-1">
              First in
            </div>
            <div className="text-[12.5px] text-[#a6a09a] mt-0.5">
              Buys before the spike
            </div>
          </div>
          <div className="rounded-[14px] bg-[#0b0b0b] border border-white/[0.06] p-4">
            <div className="text-[12px] text-[#868f97]">Copier cost</div>
            <div className="text-[20px] font-semibold text-[#ff9d5c] mt-1">
              Delay + slippage
            </div>
            <div className="text-[12.5px] text-[#a6a09a] mt-0.5">
              Adds up on every trade
            </div>
          </div>
          <div className="rounded-[14px] bg-[#0b0b0b] border border-white/[0.06] p-4">
            <div className="text-[12px] text-[#868f97]">Without a check</div>
            <div className="text-[20px] font-semibold text-[#fb7185] mt-1">
              Blind risk
            </div>
            <div className="text-[12.5px] text-[#a6a09a] mt-0.5">
              No limits before swapping
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 3 · WHAT KRILLBILL DOES (Editorial 2x2 Bento Grid with UI Previews)
   ============================================================================ */
const SlideSolution = React.memo(function SlideSolution() {
  return (
    <div className="relative w-full h-full px-[104px] pt-[122px] pb-[104px] flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-end justify-between gap-8">
        <div>
          <span className="pitch-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ff6a2b]/12 border border-[#ff9d5c]/30 text-[13px] font-medium text-[#ff9d5c] mb-4">
            What KrillBill does
          </span>
          <h2
            style={{ '--d': 0.08 } as React.CSSProperties}
            className="pitch-stagger text-[56px] font-medium leading-[1.04] tracking-[-0.045em] text-white"
          >
            What KrillBill checks{' '}
            <span className="text-[#a6a09a]">before you copy a wallet.</span>
          </h2>
        </div>
        <p
          style={{ '--d': 0.14 } as React.CSSProperties}
          className="pitch-stagger max-w-[440px] text-[18px] leading-[1.48] text-[#a6a09a] text-right"
        >
          CoinGecko and Jupiter do all the math. The AI only explains the
          numbers.
        </p>
      </div>

      {/* 2x2 Rounded Charcoal Bento Grid */}
      <div className="grid grid-cols-2 gap-6 mt-7 flex-1 max-h-[640px]">
        {/* Card 1: Copyability Score */}
        <div
          style={{ '--d': 0.16 } as React.CSSProperties}
          className="pitch-stagger rounded-[22px] bg-[#131313] border border-white/[0.08] p-7 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,245,230,0.06)] flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[#ff9d5c] text-[14px] font-medium mb-2">
                <Gauge className="w-4 h-4" />
                <span>Copyability Score</span>
              </div>
              <h3 className="text-[28px] font-semibold tracking-[-0.03em] text-white">
                0 to 100 rating
              </h3>
              <p className="mt-2 text-[17px] leading-[1.45] text-[#a6a09a]">
                Rates each wallet based on delay impact, pool size, how long
                they hold, and how often they win.
              </p>
            </div>
            <div className="shrink-0 rounded-[16px] bg-[#0b0b0b] border border-[#34d399]/30 px-4 py-3 text-center">
              <div
                style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                className="text-[30px] font-bold text-[#34d399] leading-none tabular-nums"
              >
                0-100
              </div>
              <div className="text-[11px] font-medium text-[#a6a09a] mt-1.5">
                COPYABLE / TRAP
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 pt-4 border-t border-white/[0.06] text-[13px]">
            {['Delay', 'Pool size', 'Hold time', 'Win rate'].map((m) => (
              <div
                key={m}
                className="rounded-full bg-[#0b0b0b] border border-white/[0.06] py-1.5 px-3 text-center text-[#cccccc]"
              >
                {m}
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Latency & Slippage Replay */}
        <div
          style={{ '--d': 0.22 } as React.CSSProperties}
          className="pitch-stagger rounded-[22px] bg-[#131313] border border-white/[0.08] p-7 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,245,230,0.06)] flex flex-col justify-between"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[#ff9d5c] text-[14px] font-medium mb-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Delay simulation</span>
            </div>
            <h3 className="text-[28px] font-semibold tracking-[-0.03em] text-white">
              Replay trades 2s to 60s late
            </h3>
            <p className="mt-2 text-[17px] leading-[1.45] text-[#a6a09a]">
              Uses minute-by-minute CoinGecko prices and real pool sizes to
              estimate your fill price, slippage, and net profit.
            </p>
          </div>

          <div className="rounded-[14px] bg-[#0b0b0b] border border-white/[0.06] px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {['2s', '5s', '10s', '30s', '60s'].map((s) => (
                <span
                  key={s}
                  style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-medium ${
                    s === '10s'
                      ? 'bg-[#ff6a2b]/20 border border-[#ff9d5c]/50 text-[#ffd9a8]'
                      : 'text-[#868f97]'
                  }`}
                >
                  {s}
                </span>
              ))}
            </div>
            <span className="text-[13px] text-[#a6a09a]">
              Trade sizes: <strong className="text-white">$10 to $100+</strong>
            </span>
          </div>
        </div>

        {/* Card 3: AI Whale Autopsy */}
        <div
          style={{ '--d': 0.28 } as React.CSSProperties}
          className="pitch-stagger rounded-[22px] bg-[#131313] border border-white/[0.08] p-7 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,245,230,0.06)] flex flex-col justify-between"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[#ff9d5c] text-[14px] font-medium mb-2">
              <Brain className="w-4 h-4" />
              <span>AI Whale Autopsy</span>
            </div>
            <h3 className="text-[28px] font-semibold tracking-[-0.03em] text-white">
              Trader profile &amp; Q&amp;A
            </h3>
            <p className="mt-2 text-[17px] leading-[1.45] text-[#a6a09a]">
              Labels how the wallet trades from its real audit numbers and flags
              the main risks in plain English.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-3">
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0b0b0b] border border-[#34d399]/30 text-[13px] font-medium text-[#34d399]">
              <MoeWhaleIcon size={20} framed={false} />
              Deep-Water Whale
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0b0b0b] border border-[#ff9d5c]/30 text-[13px] font-medium text-[#ff9d5c]">
              <MoeSharkIcon size={20} framed={false} />
              Sniper Shark
            </span>
            <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0b0b0b] border border-[#fb7185]/30 text-[13px] font-medium text-[#fb7185]">
              Exit Liquidity Bait
            </span>
          </div>
        </div>

        {/* Card 4: Krill Shield & Jupiter Guard */}
        <div
          style={{ '--d': 0.34 } as React.CSSProperties}
          className="pitch-stagger rounded-[22px] bg-[#131313] border border-[#ff9d5c]/22 p-7 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,217,168,0.1)] flex flex-col justify-between"
        >
          <div>
            <div className="inline-flex items-center gap-2 text-[#34d399] text-[14px] font-medium mb-2">
              <MoeTurtleIcon size={18} framed={false} />
              <span>Krill Shield &amp; Jupiter Guard</span>
            </div>
            <h3 className="text-[28px] font-semibold tracking-[-0.03em] text-white">
              Safety limits you can use
            </h3>
            <p className="mt-2 text-[17px] leading-[1.45] text-[#a6a09a]">
              Sets a max delay, minimum pool size, and slippage cap in one
              click, then checks live Jupiter Swap quotes against those limits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-3">
            {[
              'Skip thin pools',
              'Max slippage cap',
              'Live Jupiter quote',
              'Direct swap link',
            ].map((rule) => (
              <span
                key={rule}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0b0b0b] border border-white/[0.08] text-[13px] text-[#f8f8f5]"
              >
                <Check className="w-3.5 h-3.5 text-[#34d399]" />
                {rule}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 4 · HOW TO USE KRILLBILL (4 Easy Steps + App Tab Guide)
   ============================================================================ */
const SlideHowToUse = React.memo(function SlideHowToUse() {
  const steps = [
    {
      num: '1',
      tab: 'Discover',
      title: 'Pick or paste a wallet',
      body: 'Open the app and pick a live trending Solana whale from CoinGecko, or paste any Solana address into the search bar.',
      icon: Compass,
    },
    {
      num: '2',
      tab: 'Overview',
      title: 'Set delay and trade size',
      body: 'Slide your copy delay (2s to 60s) and trade size ($10 to $100) to compare the whale curve with your simulated return.',
      icon: SlidersHorizontal,
    },
    {
      num: '3',
      tab: 'AI Autopsy & Forensics',
      title: 'Turn on Krill Shield',
      body: 'Read the trader profile and per-trade slippage table, then click Apply Krill Shield to filter out thin-pool traps.',
      icon: Brain,
    },
    {
      num: '4',
      tab: 'Jupiter Guard',
      title: 'Check live quote and swap',
      body: 'Look at what the whale currently holds, pull a live Jupiter quote with price-impact checks, and swap only if it passes.',
      icon: Zap,
    },
  ];

  return (
    <div className="relative w-full h-full px-[104px] pt-[122px] pb-[106px] flex flex-col justify-between">
      {/* Header */}
      <div className="text-center max-w-[1100px] mx-auto">
        <span className="pitch-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ff6a2b]/12 border border-[#ff9d5c]/30 text-[13px] font-medium text-[#ff9d5c] mb-4">
          How to use it
        </span>
        <h2
          style={{ '--d': 0.08 } as React.CSSProperties}
          className="pitch-stagger text-[60px] font-medium leading-[1.05] tracking-[-0.045em] text-white"
        >
          Check any Solana whale{' '}
          <span className="text-[#ff9d5c]">in four steps.</span>
        </h2>
        <p
          style={{ '--d': 0.14 } as React.CSSProperties}
          className="pitch-stagger mt-3.5 text-[21px] text-[#a6a09a]"
        >
          No signup and no wallet connection needed to run a check.
        </p>
      </div>

      {/* 4 Rounded Step Cards */}
      <div className="grid grid-cols-4 gap-6 mt-6">
        {steps.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={s.num}
              style={{ '--d': 0.18 + idx * 0.08 } as React.CSSProperties}
              className="pitch-stagger relative rounded-[22px] bg-[#131313] border border-white/[0.08] p-7 shadow-[0_20px_48px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,245,230,0.06)] flex flex-col justify-between min-h-[380px]"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#ff9d5c] to-[#ff6a2b] text-[#161210] text-[18px] font-bold flex items-center justify-center shadow-[0_8px_20px_rgba(255,106,43,0.3)]">
                    {s.num}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#0b0b0b] border border-white/[0.08] flex items-center justify-center text-[#cccccc]">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <h3 className="text-[25px] font-semibold tracking-[-0.025em] text-white leading-snug">
                  {s.title}
                </h3>
                <p className="mt-3 text-[17px] leading-[1.5] text-[#a6a09a]">
                  {s.body}
                </p>
              </div>

              <div className="pt-5 mt-6 border-t border-dashed border-[#2a2523] flex items-center justify-between">
                <span className="text-[13px] font-medium text-[#ffd9a8]">
                  {s.tab}
                </span>
                <span className="w-6 h-6 rounded-full bg-[#34d399]/15 text-[#34d399] inline-flex items-center justify-center">
                  <Check className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Reassurance Strip */}
      <div
        style={{ '--d': 0.48 } as React.CSSProperties}
        className="pitch-stagger rounded-[20px] bg-[#131313] border border-[#ffd9a8]/15 px-8 py-5 flex items-center justify-between gap-6"
      >
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#34d399]/15 border border-[#34d399]/30 flex items-center justify-center text-[#34d399]">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[18px] font-semibold text-white">
              Try it now
            </div>
            <div className="text-[15px] text-[#a6a09a]">
              Load a sample wallet in one click, or connect Phantom or Solflare inside Jupiter Guard when you are ready to swap.
            </div>
          </div>
        </div>
        <Link
          href="/app?demo=1"
          data-no-slide-nav
          className="shrink-0 px-6 py-3 rounded-full bg-[#fffaf2] text-[#161210] hover:bg-white text-[15px] font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <span>Try sample wallet</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 5 · HOW THE DATA FLOWS (KrillBill Curved Signal Beam Pipeline)
   ============================================================================ */
const SlidePipeline = React.memo(function SlidePipeline({
  topWhale,
  reducedMotion,
}: {
  topWhale: WhaleCandidate | null;
  reducedMotion: boolean;
}) {
  const sources = [
    { label: 'Trending & top traders', sub: 'CoinGecko Pro' },
    { label: 'Wallet trades & balances', sub: 'CoinGecko Pro' },
    { label: '1m OHLCV candles', sub: 'Price moves' },
    { label: 'Batch pool reserves', sub: 'Pool sizes' },
    { label: 'Jupiter Swap v1', sub: 'Live quotes' },
  ];

  const outputs = [
    { label: 'Copyability Score', sub: '0 to 100 rating' },
    { label: 'Delay decay curve', sub: '2s to 60s replay' },
    { label: 'AI Whale Autopsy', sub: 'Reads audit JSON' },
    { label: 'Krill Shield rules', sub: 'Live swap guard' },
  ];

  return (
    <div className="relative w-full h-full px-[104px] pt-[120px] pb-[102px] flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-end justify-between gap-8">
        <div>
          <span className="pitch-stagger inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ff6a2b]/12 border border-[#ff9d5c]/30 text-[13px] font-medium text-[#ff9d5c] mb-4">
            The data
          </span>
          <h2
            style={{ '--d': 0.08 } as React.CSSProperties}
            className="pitch-stagger text-[54px] font-medium leading-[1.04] tracking-[-0.045em] text-white"
          >
            Same data, same answer.{' '}
            <span className="text-[#a6a09a]">Every number is live.</span>
          </h2>
        </div>

        {topWhale && (
          <div
            style={{ '--d': 0.14, fontFamily: 'var(--font-jetbrains-mono)' } as React.CSSProperties}
            className="pitch-stagger px-5 py-3 rounded-full bg-[#131313] border border-[#34d399]/30 flex items-center gap-3.5 text-[13.5px] tabular-nums shrink-0"
          >
            <span className="w-2 h-2 rounded-full bg-[#34d399]" />
            <span className="text-[#a6a09a]">Live CoinGecko whale:</span>
            <span className="text-white font-semibold">
              {formatShortAddr(topWhale.address)}
            </span>
            <span className="text-[#34d399] font-semibold">
              {formatCompactUsd(topWhale.realizedPnlUsd)}
            </span>
          </div>
        )}
      </div>

      {/* KrillBill Signature Top-to-Bottom Curved Bezier Signal Diagram */}
      <div className="relative flex flex-col items-center my-auto">
        {/* 5 Top Source Pills */}
        <div className="grid grid-cols-5 gap-4 w-full">
          {sources.map((src, i) => (
            <div
              key={src.label}
              style={{ '--d': 0.14 + i * 0.04 } as React.CSSProperties}
              className="pitch-stagger rounded-[16px] bg-[#131313] border border-white/[0.08] px-4 py-4 text-center shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
            >
              <div className="inline-flex items-center gap-2 text-[15px] font-semibold text-white">
                <span className="w-2 h-2 rounded-full bg-[#ff9d5c]" />
                <span>{src.label}</span>
              </div>
              <div className="text-[13px] text-[#868f97] mt-1">{src.sub}</div>
            </div>
          ))}
        </div>

        {/* 5 Converging Smooth Bezier Beams */}
        <svg
          viewBox="0 0 1600 130"
          className="w-full h-[126px] pointer-events-none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[
            'M 160 0 C 160 76, 720 52, 720 130',
            'M 480 0 C 480 74, 760 56, 760 130',
            'M 800 0 L 800 130',
            'M 1120 0 C 1120 74, 840 56, 840 130',
            'M 1440 0 C 1440 76, 880 52, 880 130',
          ].map((d, idx) => (
            <g key={d}>
              <path
                d={d}
                fill="none"
                stroke="rgba(255, 217, 168, 0.16)"
                strokeWidth="2"
              />
              {!reducedMotion && (
                <path
                  d={d}
                  fill="none"
                  stroke="#ff9d5c"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  style={{ animationDelay: `${idx * 0.35}s` }}
                  className="kb-pitch-beam-flow"
                />
              )}
            </g>
          ))}
        </svg>

        {/* Central KrillBill Core Pill Card */}
        <div
          style={{ '--d': 0.24 } as React.CSSProperties}
          className="pitch-stagger-scale rounded-[22px] bg-gradient-to-b from-[#1f130d] to-[#120b08] border border-[#ff9d5c]/45 px-10 py-5 shadow-[0_24px_64px_rgba(255,106,43,0.18),inset_0_1px_0_rgba(255,245,230,0.16)] flex items-center gap-5"
        >
          <KrillLogo size={48} />
          <div>
            <div className="text-[24px] font-semibold tracking-[-0.03em] text-white leading-tight">
              KrillBill Core
            </div>
            <div className="text-[14px] text-[#ffd9a8]/85 mt-1">
              Runs on the server with short-lived caching. API keys stay off the browser.
            </div>
          </div>
        </div>

        {/* 4 Branching Smooth Bezier Beams */}
        <svg
          viewBox="0 0 1600 130"
          className="w-full h-[126px] pointer-events-none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[
            'M 730 0 C 730 72, 200 62, 200 130',
            'M 775 0 C 775 72, 600 62, 600 130',
            'M 825 0 C 825 72, 1000 62, 1000 130',
            'M 870 0 C 870 72, 1400 62, 1400 130',
          ].map((d, idx) => (
            <g key={d}>
              <path
                d={d}
                fill="none"
                stroke="rgba(52, 211, 153, 0.16)"
                strokeWidth="2"
              />
              {!reducedMotion && (
                <path
                  d={d}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  style={{ animationDelay: `${0.4 + idx * 0.35}s` }}
                  className="kb-pitch-beam-flow"
                />
              )}
            </g>
          ))}
        </svg>

        {/* 4 Output Pills */}
        <div className="grid grid-cols-4 gap-5 w-full">
          {outputs.map((out, i) => (
            <div
              key={out.label}
              style={{ '--d': 0.32 + i * 0.05 } as React.CSSProperties}
              className="pitch-stagger rounded-[16px] bg-[#131313] border border-[#34d399]/22 px-5 py-4 text-center shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
            >
              <div className="inline-flex items-center gap-2 text-[16px] font-semibold text-white">
                <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                <span>{out.label}</span>
              </div>
              <div className="text-[13.5px] text-[#a6a09a] mt-1">{out.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

/* ============================================================================
   SLIDE 6 · CLOSING CTA (KrillBill Ember Flare Horizon Finale)
   ============================================================================ */
const SlideClosing = React.memo(function SlideClosing() {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center px-[120px] text-center">
      {/* Floating KrillLogo */}
      <div
        style={{ '--d': 0.05 } as React.CSSProperties}
        className="pitch-stagger-scale mb-8 p-4 rounded-[28px] bg-[#120d0b]/78 border border-[#ffd9a8]/25 shadow-[0_24px_64px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,245,230,0.18)] backdrop-blur-md"
      >
        <KrillLogo size={88} />
      </div>

      {/* Headline */}
      <h2
        style={{ '--d': 0.14 } as React.CSSProperties}
        className="pitch-stagger max-w-[1160px] text-[76px] font-medium leading-[1.03] tracking-[-0.045em] text-[#f8f8f5]"
      >
        Check the wallet{' '}
        <span className="text-[#f8f8f5]/76">before you copy the trade.</span>
      </h2>

      <p
        style={{ '--d': 0.22 } as React.CSSProperties}
        className="pitch-stagger mt-5 text-[23px] text-[#f8f8f5]/82 max-w-[760px]"
      >
        Built for the Superteam Earn CoinGecko API Hackathon on Solana (Long
        Tail track).
      </p>

      {/* Primary Pill CTAs (KrillBill exact button grammar) */}
      <div
        data-no-slide-nav
        style={{ '--d': 0.28 } as React.CSSProperties}
        className="pitch-stagger mt-10 flex items-center gap-4"
      >
        <Link
          href="/app"
          className="px-9 py-4 rounded-full bg-[#fffaf2] text-[#161210] hover:bg-white text-[17px] font-semibold inline-flex items-center gap-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.45)] transition-all"
        >
          <span>Open app</span>
          <ArrowRight className="w-5 h-5" />
        </Link>
        <Link
          href="/app?demo=1"
          className="px-8 py-4 rounded-full bg-[#120d0b]/82 border border-[#ffd9a8]/30 text-[#f8f8f5] hover:border-[#ffd9a8]/70 hover:bg-[#1a110d]/92 text-[17px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-all"
        >
          <span>Try a sample wallet</span>
        </Link>
        <Link
          href="/"
          className="px-7 py-4 rounded-full bg-[#120d0b]/60 border border-white/[0.15] text-[#cccccc] hover:text-white hover:border-white/[0.35] text-[16px] font-medium inline-flex items-center gap-2 backdrop-blur-md transition-all"
        >
          <Home className="w-4 h-4 text-[#ff9d5c]" />
          <span>Back to home</span>
        </Link>
      </div>

      {/* Stack Pills */}
      <div
        style={{ '--d': 0.36 } as React.CSSProperties}
        className="pitch-stagger mt-11 flex flex-wrap items-center justify-center gap-3"
      >
        {[
          'CoinGecko Pro API',
          'Jupiter Swap v1',
          'Solana Wallet Adapter',
          'AI Whale Autopsy',
          'Read-only, no wallet needed',
        ].map((item) => (
          <span
            key={item}
            className="px-4 py-2 rounded-full bg-[#120d0b]/75 border border-white/[0.12] text-[13.5px] font-medium text-[#f8f8f5]/85 backdrop-blur-md"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
});
