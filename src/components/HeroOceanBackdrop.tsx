'use client';

import React, { useId } from 'react';

interface KrillMember {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotate: number;
  opacity: number;
  bobDelay: string;
  bobDuration: string;
}

// Positioned strictly behind the whale's tail (whale spans ~x=-155 to +155)
const KRILL_SCHOOL: KrillMember[] = [
  { id: 'k1', x: -206, y: -14, scale: 1.08, rotate: -4, opacity: 0.78, bobDelay: '0s', bobDuration: '3.6s' },
  { id: 'k2', x: -252, y: 26, scale: 0.96, rotate: 3, opacity: 0.72, bobDelay: '-1.1s', bobDuration: '4.1s' },
  { id: 'k3', x: -298, y: -38, scale: 0.86, rotate: -6, opacity: 0.58, bobDelay: '-2.2s', bobDuration: '3.8s' },
  { id: 'k4', x: -344, y: 8, scale: 1.02, rotate: -1, opacity: 0.68, bobDelay: '-0.6s', bobDuration: '4.4s' },
  { id: 'k5', x: -402, y: 42, scale: 0.82, rotate: 5, opacity: 0.52, bobDelay: '-1.8s', bobDuration: '3.9s' },
  { id: 'k6', x: -446, y: -22, scale: 0.76, rotate: -3, opacity: 0.46, bobDelay: '-2.9s', bobDuration: '4.2s' },
];

export function HeroOceanBackdrop() {
  const uid = useId().replace(/:/g, '');
  const whaleFillId = `kb-bg-whale-fill-${uid}`;
  const whaleStrokeId = `kb-bg-whale-stroke-${uid}`;
  const whaleBellyId = `kb-bg-whale-belly-${uid}`;
  const wakeGradId = `kb-bg-wake-${uid}`;
  const krillGradId = `kb-bg-krill-${uid}`;
  const krillTailId = `kb-bg-krill-tail-${uid}`;
  const softGlowId = `kb-bg-glow-${uid}`;

  return (
    <div className="kb-ocean-backdrop" aria-hidden="true">
      <svg
        className="kb-ocean-svg"
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={whaleFillId} x1="-150" y1="-55" x2="155" y2="55" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479ffa" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#6eb6ff" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#a7d4ff" stopOpacity="0.2" />
          </linearGradient>

          <linearGradient id={whaleStrokeId} x1="-155" y1="0" x2="155" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479ffa" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#7cc0ff" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#c5e4ff" stopOpacity="0.72" />
          </linearGradient>

          <linearGradient id={whaleBellyId} x1="-80" y1="10" x2="130" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479ffa" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#8fc7ff" stopOpacity="0.22" />
          </linearGradient>

          <linearGradient id={wakeGradId} x1="-490" y1="0" x2="-135" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff6a2b" stopOpacity="0" />
            <stop offset="35%" stopColor="#ffa16c" stopOpacity="0.34" />
            <stop offset="78%" stopColor="#479ffa" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#8fc7ff" stopOpacity="0.06" />
          </linearGradient>

          <linearGradient id={krillGradId} x1="-22" y1="-10" x2="22" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff5a26" />
            <stop offset="52%" stopColor="#ffa16c" />
            <stop offset="100%" stopColor="#ffd9a8" />
          </linearGradient>

          <linearGradient id={krillTailId} x1="-28" y1="0" x2="-12" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f43f2e" />
            <stop offset="100%" stopColor="#ff884d" />
          </linearGradient>

          <filter id={softGlowId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Full-bleed swimming convoy: Whale always leads on the right; Krill school trails strictly behind */}
        <g className="kb-ocean-convoy">
          <g className="kb-ocean-vertical-drift">
            {/* Hydrodynamic wake ribbons streaming back from the whale fluke */}
            <path
              d="M -146 2 C -215 -18, -285 20, -365 -6 C -415 -22, -455 -8, -505 -12"
              stroke={`url(#${wakeGradId})`}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="10 8"
              className="kb-wake-ribbon"
            />
            <path
              d="M -142 12 C -210 34, -295 4, -378 28 C -428 42, -468 24, -518 30"
              stroke={`url(#${wakeGradId})`}
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeDasharray="7 9"
              className="kb-wake-ribbon kb-wake-ribbon-slow"
            />
            <path
              d="M -150 -8 C -235 -42, -315 -14, -405 -34"
              stroke={`url(#${wakeGradId})`}
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* School of 6 clearly recognizable geometric Krill swimming behind the Whale */}
            {KRILL_SCHOOL.map((k) => (
              <g
                key={k.id}
                transform={`translate(${k.x}, ${k.y}) rotate(${k.rotate}) scale(${k.scale})`}
                opacity={k.opacity}
              >
                <g
                  className="kb-bg-krill"
                  style={{
                    animationDelay: k.bobDelay,
                    animationDuration: k.bobDuration,
                  }}
                >
                  {/* Twin sweeping forward antennae */}
                  <path
                    d="M 15 -4 C 24 -12, 33 -11, 39 -6"
                    stroke="#ffd9a8"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeOpacity="0.82"
                  />
                  <path
                    d="M 13 -6 C 21 -16, 29 -17, 36 -13"
                    stroke="#ffa16c"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                    strokeOpacity="0.65"
                  />

                  {/* Subtle swimming legs underneath */}
                  <path
                    d="M 6 6 L 3 12 M 0 6.5 L -3 12.5 M -6 6 L -9 11.5"
                    stroke="#ffa16c"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    strokeOpacity="0.55"
                  />

                  {/* Split chevron tail fluke */}
                  <path
                    d="M -17 0 L -29 -8.5 L -24 -1 L -17 0 Z"
                    fill={`url(#${krillTailId})`}
                  />
                  <path
                    d="M -17 1 L -28 8.5 L -23.5 1.8 L -17 1 Z"
                    fill="#ffa16c"
                  />

                  {/* Segmented carapace Plate 3 (rear) */}
                  <path
                    d="M -17.5 -2.5 L -8.5 -5.8 L -7 4.8 L -17.5 2.5 Z"
                    fill={`url(#${krillGradId})`}
                  />
                  {/* Segmented carapace Plate 2 (mid) */}
                  <path
                    d="M -6.2 -6.2 L 4.8 -7.4 L 5.8 5.2 L -4.8 5.2 Z"
                    fill={`url(#${krillGradId})`}
                  />
                  {/* Segmented carapace Plate 1 (head & rostrum) */}
                  <path
                    d="M 7 -7 C 13.5 -6.5, 19.5 -3.2, 22.5 0.5 C 19 4.2, 13.5 5.8, 7.6 5.2 Z"
                    fill={`url(#${krillGradId})`}
                  />

                  {/* Crisp eye dot */}
                  <circle cx="16.5" cy="-1.4" r="1.4" fill="#120c09" />
                </g>
              </g>
            ))}

            {/* Monumental Geometric Whale leading the convoy (~310px wide) */}
            <g className="kb-bg-whale" filter={`url(#${softGlowId})`}>
              {/* Articulated sweeping tail fluke */}
              <g className="kb-whale-fluke">
                <path
                  d="M -112 4 C -126 -8, -142 -28, -158 -38 C -150 -16, -144 -2, -138 4 C -145 12, -152 24, -156 38 C -138 28, -124 14, -112 8 Z"
                  fill={`url(#${whaleFillId})`}
                  stroke={`url(#${whaleStrokeId})`}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>

              {/* Main architectural whale body */}
              <path
                d="M -114 4 C -82 -26, -34 -52, 34 -54 C 92 -56, 138 -32, 152 -4 C 158 8, 154 24, 138 32 C 102 48, 22 46, -42 32 C -74 25, -96 16, -114 8 Z"
                fill={`url(#${whaleFillId})`}
                stroke={`url(#${whaleStrokeId})`}
                strokeWidth="1.65"
                strokeLinejoin="round"
              />

              {/* Faceted ventral belly plane */}
              <path
                d="M -46 28 C 12 38, 86 38, 136 26 C 144 22, 148 16, 149 11 C 102 22, 26 24, -46 14 Z"
                fill={`url(#${whaleBellyId})`}
              />

              {/* Architectural contour ridge lines */}
              <path
                d="M -92 6 C -48 -14, 18 -24, 96 -18 C 122 -16, 139 -8, 148 2"
                stroke="#8fc7ff"
                strokeOpacity="0.34"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <path
                d="M -38 22 C 20 30, 82 30, 134 19"
                stroke="#8fc7ff"
                strokeOpacity="0.28"
                strokeWidth="1"
                strokeLinecap="round"
              />

              {/* Sweeping pectoral fin */}
              <path
                d="M 38 18 C 24 38, 6 58, -18 68 C -6 46, 2 30, 12 16 Z"
                fill={`url(#${whaleFillId})`}
                stroke={`url(#${whaleStrokeId})`}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />

              {/* Subtle dorsal crest accent */}
              <path
                d="M -38 -40 L -24 -52 L -14 -44"
                stroke="#7cc0ff"
                strokeOpacity="0.5"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Twin signal spout arcs */}
              <path
                d="M 102 -50 C 98 -64, 88 -72, 76 -72"
                stroke="#8fc7ff"
                strokeOpacity="0.45"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d="M 108 -49 C 110 -63, 120 -70, 131 -68"
                stroke="#8fc7ff"
                strokeOpacity="0.38"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Luminous eye node */}
              <circle cx="116" cy="0" r="3" fill="#a7d4ff" fillOpacity="0.88" />
              <circle cx="116" cy="0" r="7" stroke="#479ffa" strokeOpacity="0.38" strokeWidth="1" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
