import type { Metadata } from 'next';
import { LandingPageClient } from '@/components/LandingPageClient';
import { getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/seo';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

export default function LandingPage() {
  const siteUrl = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
      },
      {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        alternateName: SITE_TITLE,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web',
        url: `${siteUrl}/app`,
        description: SITE_DESCRIPTION,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          'Deterministic Solana copy-trade latency decay modeling',
          'Pool liquidity & slippage forensics powered by CoinGecko API',
          'AI Whale Autopsy & behavioral archetype classification',
          'Live Jupiter swap quotes & Krill Shield execution guardrails',
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPageClient />
    </>
  );
}
