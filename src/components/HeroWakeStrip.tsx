'use client';

import React, { useId } from 'react';

interface HeroWakeStripProps {
  paused?: boolean;
}

const WAKE_PATH =
  'M 24 44 C 110 44, 156 42, 224 38 C 288 34, 336 18, 412 18 C 488 18, 540 34, 656 32';

export function HeroWakeStrip({ paused = false }: HeroWakeStripProps) {
  const uid = useId().replace(/:/g, '');
  const pathId = `kb-wake-path-${uid}`;
  const wakeGradId = `kb-wake-grad-${uid}`;
  const whaleGradId = `kb-whale-grad-${uid}`;
  const glowId = `kb-wake-glow-${uid}`;

  return (
    <div
      className="kb-wake-strip"
      role="img"
      aria-label="Illustration of a whale moving ahead along a price curve while smaller krill follow seconds behind in its wake"
    >
      <div className="kb-wake-meta">
        <span className="kb-wake-tag kb-wake-tag-whale">
          <span className="kb-wake-dot kb-wake-dot-whale" aria-hidden="true" />
          <span>Whale fill · t+0s</span>
        </span>
        <span className="kb-wake-tag kb-wake-tag-krill">
          <span className="kb-wake-dot kb-wake-dot-krill" aria-hidden="true" />
          <span>Krill wake · +5s to +15s</span>
        </span>
      </div>

      <svg
        className="kb-wake-svg"
        viewBox="0 0 680 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <path id={pathId} d={WAKE_PATH} />

          <linearGradient id={wakeGradId} x1="24" y1="32" x2="656" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff6a2b" stopOpacity="0.1" />
            <stop offset="32%" stopColor="#ffa16c" stopOpacity="0.55" />
            <stop offset="68%" stopColor="#479ffa" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#8fc7ff" stopOpacity="0.16" />
          </linearGradient>

          <linearGradient id={whaleGradId} x1="-18" y1="-8" x2="18" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479ffa" />
            <stop offset="100%" stopColor="#a7d4ff" />
          </linearGradient>

          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle depth grid lines */}
        <line x1="24" y1="20" x2="656" y2="20" stroke="rgba(255,217,168,0.06)" strokeDasharray="3 5" />
        <line x1="24" y1="44" x2="656" y2="44" stroke="rgba(255,217,168,0.08)" strokeDasharray="3 5" />

        {/* Base price-impact track */}
        <use
          href={`#${pathId}`}
          stroke="rgba(255,217,168,0.14)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Animated glowing wake ribbon */}
        <use
          href={`#${pathId}`}
          className="kb-wake-flow"
          stroke={`url(#${wakeGradId})`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="130 560"
        />

        {/* Slippage / price-jump marker near the crest */}
        <g opacity="0.65">
          <line
            x1="412"
            y1="18"
            x2="412"
            y2="44"
            stroke="rgba(255,157,92,0.4)"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <circle cx="412" cy="18" r="2.2" fill="#ffa16c" />
        </g>

        {/* Geometric Whale leading the move */}
        <g
          filter={`url(#${glowId})`}
          transform={paused ? 'translate(418, 18) rotate(2)' : undefined}
        >
          {/* Subtle blue wake arc behind tail */}
          <path
            d="M-24 -3 C-28 -1, -28 1, -24 3"
            stroke="#8fc7ff"
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Faceted geometric whale silhouette facing right */}
          <path
            d="M-14 1.5 L-21 -4.5 L-19.5 0 L-21 4.5 L-14 1.5 Z"
            fill="#479ffa"
          />
          <path
            d="M-14 1.5 C-9 -6, 6 -7.5, 14 -1.5 C16.5 0.3, 16.5 3.4, 13.5 4.6 C7 6.8, -6 6.2, -14 1.5 Z"
            fill={`url(#${whaleGradId})`}
          />
          <path
            d="M-6 2.8 C1 4.2, 8 4, 13 2.5"
            stroke="#0b0b0b"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <circle cx="9.5" cy="-0.6" r="1.15" fill="#0b0b0b" />

          {!paused && (
            <animateMotion
              dur="7.5s"
              repeatCount="indefinite"
              rotate="auto"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.42 0 0.58 1"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          )}
        </g>

        {/* Krill 1 (+5s behind whale) */}
        <g
          filter={`url(#${glowId})`}
          transform={paused ? 'translate(332, 26) rotate(-14)' : undefined}
        >
          <path
            d="M-6 -2.6 L4.5 0 L-6 2.6 L-3.4 0 Z"
            fill="#ffd9a8"
          />
          {!paused && (
            <animateMotion
              dur="7.5s"
              begin="-0.75s"
              repeatCount="indefinite"
              rotate="auto"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.42 0 0.58 1"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          )}
        </g>

        {/* Krill 2 (+10s behind whale) */}
        <g
          transform={paused ? 'translate(274, 34) rotate(-8)' : undefined}
          opacity="0.88"
        >
          <path
            d="M-5 -2.2 L3.8 0 L-5 2.2 L-2.8 0 Z"
            fill="#ffa16c"
          />
          {!paused && (
            <animateMotion
              dur="7.5s"
              begin="-1.45s"
              repeatCount="indefinite"
              rotate="auto"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.42 0 0.58 1"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          )}
        </g>

        {/* Krill 3 (+15s behind whale) */}
        <g
          transform={paused ? 'translate(212, 38) rotate(-4)' : undefined}
          opacity="0.72"
        >
          <path
            d="M-4.2 -1.9 L3.2 0 L-4.2 1.9 L-2.2 0 Z"
            fill="#ff6a2b"
          />
          {!paused && (
            <animateMotion
              dur="7.5s"
              begin="-2.15s"
              repeatCount="indefinite"
              rotate="auto"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.42 0 0.58 1"
            >
              <mpath href={`#${pathId}`} />
            </animateMotion>
          )}
        </g>
      </svg>
    </div>
  );
}
