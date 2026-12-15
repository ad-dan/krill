import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { WalletProvider } from '@/components/WalletProvider';
import './globals.css';

// Single typeface across the entire app (Fey's recommended Calibre substitute)
const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KrillBill — Solana Copy-Trade Reality Check & Whale Forensics',
  description:
    'Audit any Solana whale before you copy-trade. Deterministic latency decay, slippage modeling, AI Whale Autopsy, and live Jupiter execution guardrails powered by CoinGecko API.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${inter.variable} dark h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#0b0b0b] text-white selection:bg-[#ffa16c]/30 selection:text-white">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
