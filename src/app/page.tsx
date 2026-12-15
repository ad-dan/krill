import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { KrillLogo } from '@/components/KrillLogo';

export default function LandingPage() {
  return (
    <div className="min-h-screen w-full bg-[#0b0b0b] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col justify-between px-6 py-7 sm:px-10">
        {/* Borderless Top Bar: Strong Brand Wordmark + Single Compact Action */}
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <KrillLogo size={36} />
            <span className="text-[20px] font-bold tracking-[-0.04em] text-white">
              Krill<span className="text-[#ffa16c]">Bill</span>
            </span>
          </Link>

          <Link
            href="/app"
            className="kb-btn-primary inline-flex h-10 items-center gap-2 px-5 text-[14px]"
          >
            Open App
            <ArrowRight className="h-4 w-4 text-[#ffa16c]" />
          </Link>
        </header>

        {/* Monumental Editorial Hero — Exact Fey Typography (-0.08em), Zero Eyebrows, One Ghost Pill CTA */}
        <main className="mx-auto flex w-full max-w-[960px] flex-col items-center py-20 text-center sm:py-28">
          <h1
            className="fey-display text-white"
            style={{ fontSize: 'clamp(3.15rem, 7.6vw, 6.25rem)' }}
          >
            Copy whales,
            <br />
            not{' '}
            <span className="inline-flex align-middle -translate-y-[0.06em] mx-1">
              <KrillLogo size={58} />
            </span>{' '}
            <span className="text-[#ffa16c]">exit</span> liquidity.
          </h1>

          <p className="mt-7 max-w-[48ch] text-[16px] leading-[1.55] text-[#868f97]">
            Measure real Solana copy-trade latency decay, pool slippage, and
            live Jupiter execution before you follow a single fill.
          </p>

          <div className="mt-10">
            <Link
              href="/app"
              className="kb-btn-primary inline-flex h-12 items-center gap-2.5 px-8 text-[15px]"
            >
              Open App
              <ArrowRight className="h-4 w-4 text-[#ffa16c]" />
            </Link>
          </div>
        </main>

        {/* Crisp Hairline Footer with CoinGecko Attribution */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-[13px] text-[#868f97]">
          <div className="flex items-center gap-2.5">
            <KrillLogo size={22} />
            <span className="font-semibold text-white">
              Krill<span className="text-[#ffa16c]">Bill</span>
            </span>
            <span>Solana whale forensics</span>
          </div>

          <span>
            Market &amp; onchain data powered by{' '}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline decoration-[#525252] underline-offset-4 transition-colors duration-150 hover:text-[#ffa16c]"
            >
              CoinGecko API
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
