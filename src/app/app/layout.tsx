import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Whale Audit Terminal',
  description:
    'Paste any Solana whale wallet to simulate latency decay, pool slippage, AI Whale Autopsy, and live Jupiter Krill Shield guardrails.',
  alternates: {
    canonical: '/app',
  },
  openGraph: {
    title: 'Whale Audit Terminal · KrillBill',
    description:
      'Audit any Solana whale wallet with live CoinGecko onchain trade history, deterministic latency-decay modeling, and Jupiter swap guardrails.',
    url: '/app',
  },
  twitter: {
    title: 'Whale Audit Terminal · KrillBill',
    description:
      'Audit any Solana whale wallet with live CoinGecko onchain trade history, deterministic latency-decay modeling, and Jupiter swap guardrails.',
  },
};

export default function AppTerminalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
