import type { Metadata } from 'next';
import { PitchDeckView } from '@/components/PitchDeckView';

export const metadata: Metadata = {
  title: 'Pitch Deck · KrillBill',
  description:
    'Interactive 6-slide pitch deck for KrillBill — Solana Copy-Trade Reality Check & Whale Forensics powered by CoinGecko Pro API and Jupiter.',
  alternates: {
    canonical: '/pitch',
  },
  openGraph: {
    title: 'Pitch Deck · KrillBill',
    description:
      'See what KrillBill does and how to audit any Solana whale in 4 simple steps before you copy-trade.',
    url: '/pitch',
  },
};

export default function PitchPage() {
  return <PitchDeckView />;
}
