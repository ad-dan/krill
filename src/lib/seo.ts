export const SITE_NAME = 'KrillBill';
export const SITE_TITLE = "KrillBill — Copy Whales. Don't Get Eaten.";
export const SITE_DESCRIPTION =
  'Audit any Solana whale wallet before you copy-trade. Replay real trades with latency decay, slippage modeling, AI Whale Autopsy, and live Jupiter execution guardrails powered by CoinGecko API.';

export const SITE_KEYWORDS = [
  'Solana copy trading',
  'Solana whale tracker',
  'Solana wallet audit',
  'copy trade calculator',
  'crypto whale forensics',
  'Solana slippage simulator',
  'exit liquidity detector',
  'Jupiter swap guardrails',
  'CoinGecko onchain API',
  'DeFi risk analysis',
  'KrillBill',
];

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodHost) {
    return `https://${prodHost.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  const vercelHost = process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    return `https://${vercelHost.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return 'http://localhost:3000';
}
