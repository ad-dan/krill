import React from 'react';

interface KrillLogoProps {
  className?: string;
  size?: number;
}

/**
 * Simple moe (cute) minimalist Krill emblem in Fey Ember coral (#ffa16c)
 * framed on matte Fey Charcoal (#191919).
 */
export function KrillLogo({ className = '', size = 34 }: KrillLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Krill logo"
    >
      <rect width="64" height="64" rx="16" fill="#191919" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#525252"
        strokeOpacity="0.65"
        strokeWidth="1.5"
      />
      {/* Delicate antennae */}
      <path
        d="M23 19C18 14 13 14 10 17"
        stroke="#FFA16C"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M26 16C23 11 18 10 15 11"
        stroke="#FFBC94"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Tail fan */}
      <path d="M40 46L49 43C51 45 50 49 47 50L40 48Z" fill="#FF7E4F" />
      <path d="M39 48L46 53C44 55 40 55 38 52L38 48Z" fill="#FFA16C" />
      {/* Plump C-curved moe shrimp body */}
      <path
        d="M24 20C33 17 44 21 46 31C48 39 42 47 35 48C31 48.5 29 45 31 42C34 39 36 36 35 32C34 28 30 27 26 29C22 31 18 29 18 25C18 22 20.5 21 24 20Z"
        fill="#FFA16C"
      />
      {/* Shell segments */}
      <path
        d="M36 22C38.5 24 40 26.5 40.5 29"
        stroke="#FF7E4F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M41 31C42 34 41.5 37 40 39.5"
        stroke="#FF7E4F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Tiny swimming legs */}
      <path
        d="M27 33L24 36M30 36L27 39M32 40L29 43"
        stroke="#FFBC94"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Moe glossy eye + rosy cheek */}
      <circle cx="24.5" cy="24.5" r="2.7" fill="#0B0B0B" />
      <circle cx="23.6" cy="23.5" r="0.95" fill="#FFFFFF" />
      <ellipse
        cx="28"
        cy="27.4"
        rx="2.1"
        ry="1.25"
        fill="#FF6B7A"
        fillOpacity="0.72"
      />
    </svg>
  );
}
