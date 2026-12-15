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

// Positioned strictly behind the whale's tail fluke (whale spans ~x=-172 to +168)
const KRILL_SCHOOL: KrillMember[] = [
  { id: 'k1', x: -242, y: -14, scale: 1.08, rotate: -4, opacity: 0.78, bobDelay: '0s', bobDuration: '3.6s' },
  { id: 'k2', x: -288, y: 26, scale: 0.96, rotate: 3, opacity: 0.72, bobDelay: '-1.1s', bobDuration: '4.1s' },
  { id: 'k3', x: -334, y: -38, scale: 0.86, rotate: -6, opacity: 0.58, bobDelay: '-2.2s', bobDuration: '3.8s' },
  { id: 'k4', x: -380, y: 8, scale: 1.02, rotate: -1, opacity: 0.68, bobDelay: '-0.6s', bobDuration: '4.4s' },
  { id: 'k5', x: -438, y: 42, scale: 0.82, rotate: 5, opacity: 0.52, bobDelay: '-1.8s', bobDuration: '3.9s' },
  { id: 'k6', x: -482, y: -22, scale: 0.76, rotate: -3, opacity: 0.46, bobDelay: '-2.9s', bobDuration: '4.2s' },
];

export function HeroOceanBackdrop() {
  const uid = useId().replace(/:/g, '');
  const whaleBodyId = `kb-bg-whale-body-${uid}`;
  const whaleBackHighlightId = `kb-bg-whale-hi-${uid}`;
  const whaleBellyId = `kb-bg-whale-belly-${uid}`;
  const whaleFinId = `kb-bg-whale-fin-${uid}`;
  const whaleFlukeId = `kb-bg-whale-fluke-${uid}`;
  const whaleRimId = `kb-bg-whale-rim-${uid}`;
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
          {/* Deep architectural oceanic blue shading for the whale body */}
          <linearGradient id={whaleBodyId} x1="40" y1="-58" x2="10" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94C8FF" />
            <stop offset="36%" stopColor="#479FFA" />
            <stop offset="76%" stopColor="#1D5EB5" />
            <stop offset="100%" stopColor="#102F63" />
          </linearGradient>

          {/* Upper dorsal light facet */}
          <linearGradient id={whaleBackHighlightId} x1="-60" y1="-44" x2="145" y2="-16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7CC0FF" stopOpacity="0.1" />
            <stop offset="52%" stopColor="#C4E3FF" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#E6F3FF" stopOpacity="0.22" />
          </linearGradient>

          {/* Precision-cut pale ice ventral belly plate */}
          <linearGradient id={whaleBellyId} x1="-20" y1="8" x2="155" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479FFA" stopOpacity="0.32" />
            <stop offset="48%" stopColor="#A7D4FF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#DCEEFF" stopOpacity="0.88" />
          </linearGradient>

          {/* Swept humpback pectoral fin gradient */}
          <linearGradient id={whaleFinId} x1="36" y1="14" x2="-28" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7CC0FF" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#3B8AE0" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#153E80" stopOpacity="0.65" />
          </linearGradient>

          {/* Crescent tail fluke gradient */}
          <linearGradient id={whaleFlukeId} x1="-115" y1="-34" x2="-172" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#479FFA" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#2668C4" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#8FC7FF" stopOpacity="0.7" />
          </linearGradient>

          {/* Surface rim-light along dorsal crest */}
          <linearGradient id={whaleRimId} x1="-115" y1="-10" x2="162" y2="-10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7CC0FF" stopOpacity="0.08" />
            <stop offset="45%" stopColor="#D6ECFF" stopOpacity="0.78" />
            <stop offset="85%" stopColor="#FFFFFF" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#8FC7FF" stopOpacity="0.12" />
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
              d="M -164 2 C -235 -18, -310 20, -395 -6 C -448 -22, -490 -8, -540 -12"
              stroke={`url(#${wakeGradId})`}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="10 8"
              className="kb-wake-ribbon"
            />
            <path
              d="M -160 12 C -230 34, -320 4, -408 28 C -460 42, -502 24, -552 30"
              stroke={`url(#${wakeGradId})`}
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeDasharray="7 9"
              className="kb-wake-ribbon kb-wake-ribbon-slow"
            />
            <path
              d="M -168 -8 C -255 -42, -340 -14, -435 -34"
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

            {/* Monumental Sculptural Humpback Whale leading the convoy (~335px wide) */}
            <g className="kb-bg-whale" opacity="0.62" filter={`url(#${softGlowId})`}>
              {/* Far-side pectoral fin peeking behind for 3D depth */}
              <path
                d="M 52 24 C 38 42, 24 54, 8 60 C 18 44, 26 32, 34 22 Z"
                fill="#143A78"
                fillOpacity="0.65"
              />

              {/* Articulated crescent tail flukes with central notch */}
              <g className="kb-whale-fluke">
                {/* Upper fluke blade */}
                <path
                  d="M -116 -2 C -132 -14, -148 -32, -172 -44 C -160 -22, -152 -8, -144 -1 L -126 1 Z"
                  fill={`url(#${whaleFlukeId})`}
                />
                {/* Lower fluke blade */}
                <path
                  d="M -116 5 C -132 16, -148 32, -168 42 C -156 22, -148 10, -142 3 L -126 3 Z"
                  fill="#1B56A8"
                  fillOpacity="0.88"
                />
                {/* Crisp fluke leading-edge highlight */}
                <path
                  d="M -116 -2 C -132 -14, -148 -32, -172 -44"
                  stroke="#B6DCFF"
                  strokeOpacity="0.6"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Main streamlined whale body (long rostrum, arched back, slender tail stock) */}
              <path
                d="M -126 1 C -106 -6, -84 -15, -62 -23 C -56 -27, -50 -31, -44 -29 C -20 -42, 24 -49, 76 -45 C 118 -41, 148 -24, 164 -6 C 168 -1, 166 5, 158 8 C 142 13, 122 14, 102 13 C 62 28, 8 31, -46 21 C -82 15, -106 9, -126 5 Z"
                fill={`url(#${whaleBodyId})`}
              />

              {/* Dorsal surface light facet catching light from above */}
              <path
                d="M -52 -26 C -22 -40, 24 -47, 76 -43 C 114 -39, 142 -24, 158 -8 C 122 -18, 68 -24, 6 -22 C -22 -21, -40 -22, -52 -26 Z"
                fill={`url(#${whaleBackHighlightId})`}
              />

              {/* Precision-cut pale-ice ventral belly & throat plate */}
              <path
                d="M -22 21 C 28 32, 92 34, 148 16 C 156 13, 161 9, 162 6 C 138 14, 106 16, 72 15 C 34 15, 2 14, -22 14 Z"
                fill={`url(#${whaleBellyId})`}
              />

              {/* Signature baleen throat pleats (ventral grooves) */}
              <path
                d="M 18 19 C 56 26, 102 25, 142 15"
                stroke="#0F2D5C"
                strokeOpacity="0.42"
                strokeWidth="1.05"
                strokeLinecap="round"
              />
              <path
                d="M 28 24 C 64 30, 104 28, 138 19"
                stroke="#0F2D5C"
                strokeOpacity="0.34"
                strokeWidth="1"
                strokeLinecap="round"
              />
              <path
                d="M 46 28 C 76 32, 106 30, 132 23"
                stroke="#0F2D5C"
                strokeOpacity="0.28"
                strokeWidth="0.95"
                strokeLinecap="round"
              />

              {/* Subtle mouth line separating upper rostrum & lower jaw */}
              <path
                d="M 162 4 C 142 9, 118 10, 96 7 C 88 6, 82 8, 78 12"
                stroke="#0C2248"
                strokeOpacity="0.62"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Long, sweeping humpback pectoral fin (foreground) */}
              <path
                d="M 42 12 C 26 36, 4 62, -26 78 C -16 56, -4 34, 8 14 C 18 10, 32 10, 42 12 Z"
                fill={`url(#${whaleFinId})`}
              />
              {/* Pectoral fin luminous leading edge */}
              <path
                d="M 42 12 C 26 36, 4 62, -26 78"
                stroke="#CBE5FF"
                strokeOpacity="0.68"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Clean dorsal rim-light */}
              <path
                d="M -62 -23 C -56 -27, -50 -31, -44 -29 C -20 -42, 24 -49, 76 -45 C 118 -41, 148 -24, 164 -6"
                stroke={`url(#${whaleRimId})`}
                strokeWidth="1.5"
                strokeLinecap="round"
              />

              {/* Subtle anatomical eye tucked near jaw corner */}
              <circle cx="94" cy="3.5" r="2.1" fill="#0B1933" />
              <circle cx="94.7" cy="2.9" r="0.65" fill="#DCEEFF" fillOpacity="0.85" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
