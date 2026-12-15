import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { KrillLogo } from '@/components/KrillLogo';

export default function LandingPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col justify-between px-6 py-7">
      {/* Minimal Fey Top Bar */}
      <header className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <KrillLogo size={34} />
          <span className="text-[16px] font-semibold tracking-[-0.03em] text-white">
            Krill
          </span>
        </Link>

        <Link
          href="/app"
          className="fey-pill-cta inline-flex h-9 items-center gap-1.5 px-5 text-[13px] font-medium"
        >
          Open App
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Quiet, Compressed Fey Hero */}
      <main className="mx-auto flex max-w-[680px] flex-col items-center text-center py-24">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#525252]/70 bg-[#131313] px-3.5 py-1 text-[11px] font-medium text-[#cccccc]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4ebe96]" />
          Solana Copy-Trade Reality Check
        </span>

        <h1 className="fey-display text-[44px] sm:text-[54px] text-white tracking-[-0.08em]">
          Copy whales, not{' '}
          <span className="text-[#ffa16c]">exit</span> liquidity.
        </h1>

        <p className="mt-6 max-w-[460px] text-[15px] leading-[1.58] text-[#868f97]">
          Audit any Solana wallet before you follow a trade. Deterministic
          latency decay, pool slippage modeling, AI Whale Autopsy, and live
          Jupiter guardrails.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/app"
            className="fey-pill-cta inline-flex h-12 items-center gap-2.5 px-7 text-[14px] font-medium"
          >
            Open App
            <ArrowRight className="h-4 w-4 text-[#ffa16c]" />
          </Link>
          <Link
            href="/app?demo=1"
            className="fey-pill-ghost inline-flex h-12 items-center gap-2 px-6 text-[14px] font-medium text-[#cccccc] hover:text-white"
          >
            <span className="h-2 w-2 rounded-full bg-[#ffa16c]" />
            Try Demo Wallet
          </Link>
        </div>
      </main>

      {/* Quiet Footer with CoinGecko Attribution */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-[12px] text-[#868f97]">
        <div className="flex items-center gap-2">
          <KrillLogo size={20} />
          <span className="text-[#cccccc]">Krill</span>
          <span>· Solana Whale Forensics</span>
        </div>

        <span>
          Market &amp; onchain data powered by{' '}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline decoration-[#525252] underline-offset-4 hover:text-[#ffa16c]"
          >
            CoinGecko API
          </a>
        </span>
      </footer>
    </div>
  );
}
