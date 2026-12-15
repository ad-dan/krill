import type { Metadata } from 'next';
import { PitchDeckView } from '@/components/PitchDeckView';

export const metadata: Metadata = {
  title: 'Pitch Deck · KrillBill',
  description:
    'Interactive 6-slide pitch deck for KrillBill, a Solana copy-trade checker powered by CoinGecko Pro API and Jupiter.',
  alternates: {
    canonical: '/pitch',
  },
  openGraph: {
    title: 'Pitch Deck · KrillBill',
    description:
      'See what KrillBill does and how to check any Solana wallet in four steps before you copy its trades.',
    url: '/pitch',
  },
};

export default function PitchPage() {
  return <PitchDeckView />;
}
