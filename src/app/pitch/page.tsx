import type { Metadata } from 'next';
import { PitchDeckView } from '@/components/PitchDeckView';

export const metadata: Metadata = {
  title: 'Pitch Deck',
  description:
    'Interactive 6-slide pitch deck for KrillBill — audit any Solana whale wallet before you copy its trades, powered by CoinGecko Pro API and Jupiter.',
  alternates: {
    canonical: '/pitch',
  },
  openGraph: {
    title: 'Pitch Deck · KrillBill',
    description:
      'See what KrillBill does and how to check any Solana wallet in four steps before you copy its trades.',
    url: '/pitch',
  },
  twitter: {
    title: 'Pitch Deck · KrillBill',
    description:
      'See what KrillBill does and how to check any Solana wallet in four steps before you copy its trades.',
  },
};

export default function PitchPage() {
  return <PitchDeckView />;
}
