import { ImageResponse } from 'next/og';

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_IMAGE_ALT = "KrillBill — Copy Whales. Don't Get Eaten.";

export function createKrillOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          backgroundColor: '#070606',
          backgroundImage:
            'radial-gradient(circle at 82% 20%, rgba(255, 106, 43, 0.24) 0%, rgba(255, 106, 43, 0) 52%), radial-gradient(circle at 18% 88%, rgba(71, 159, 250, 0.14) 0%, rgba(71, 159, 250, 0) 48%)',
          color: '#f8f8f5',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <svg
              width="64"
              height="64"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                width="64"
                height="64"
                rx="16"
                fill="#19120F"
                stroke="#FFA16C"
                strokeOpacity="0.4"
                strokeWidth="1.5"
              />
              <path
                d="M23.5 18.8C18.5 14 14 14.5 11.5 18.2"
                stroke="#FFD9A8"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M27.2 16.2C23.4 11.4 18.5 10.8 14.8 12.8"
                stroke="#FFA16C"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M14.8 24.4C18.2 17.4 29.8 14.4 39.8 18.2L34.2 26.8C28.2 24.8 22.8 26.2 19.6 29.2L14.8 24.4Z"
                fill="#FFD9A8"
              />
              <path
                d="M42.4 20C47.8 24 50.6 29.8 49.5 36.2L39.8 35C40.4 31.8 39 29.2 36.4 27.8L42.4 20Z"
                fill="#FFA16C"
              />
              <path
                d="M48.6 38.8C46.8 44.4 42.6 48.6 37 50.4L33.8 42C36.6 41 38.4 39.4 39.2 37.5L48.6 38.8Z"
                fill="#FF6A2B"
              />
              <path
                d="M32.4 42.8L22.5 44.2L26.2 47.8L34.2 46.8L32.4 42.8Z"
                fill="#F43F2E"
              />
              <path
                d="M35.2 49.6L26.2 53.8L22.8 50.6L32.8 48.8L35.2 49.6Z"
                fill="#FFA16C"
              />
            </svg>

            <div
              style={{
                display: 'flex',
                fontSize: '36px',
                fontWeight: 700,
                letterSpacing: '-0.04em',
              }}
            >
              <span>Krill</span>
              <span style={{ color: '#FFA16C' }}>Bill</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 18px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 161, 108, 0.28)',
              backgroundColor: 'rgba(255, 161, 108, 0.08)',
              color: '#FFD9A8',
              fontSize: '18px',
              fontWeight: 500,
            }}
          >
            Solana Whale Forensics
          </div>
        </div>

        {/* Center Hero Headline */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            maxWidth: '980px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontSize: '74px',
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: '-0.045em',
            }}
          >
            <span>Copy Whales.</span>
            <span style={{ color: '#FFA16C' }}>Don&apos;t Get Eaten.</span>
          </div>
          <div
            style={{
              fontSize: '26px',
              lineHeight: 1.4,
              color: '#a6a09a',
            }}
          >
            Replay any Solana whale wallet with deterministic latency decay,
            pool slippage modeling, AI Whale Autopsy, and live Jupiter Krill
            Shield guardrails.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            paddingTop: '24px',
          }}
        >
          <div style={{ display: 'flex', gap: '14px' }}>
            {['Latency Decay', 'Copyability Score', 'Krill Shield'].map(
              (item) => (
                <div
                  key={item}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '10px',
                    backgroundColor: '#151312',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#e6e6e6',
                    fontSize: '18px',
                    fontWeight: 500,
                  }}
                >
                  {item}
                </div>
              ),
            )}
          </div>

          <div
            style={{
              fontSize: '18px',
              color: '#868f97',
            }}
          >
            Powered by CoinGecko API &amp; Jupiter
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
    },
  );
}
