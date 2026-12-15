import React from 'react';

interface IconProps {
  size?: number;
  framed?: boolean;
  className?: string;
}

/**
 * Minimal eyeless moe Krill (brand mark) — plump coral curve, twin antennae, soft blush.
 */
export function MoeKrillIcon({
  size = 36,
  framed = true,
  className = '',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="KrillBill krill icon"
    >
      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill="#191919" />
          <rect
            x="1"
            y="1"
            width="62"
            height="62"
            rx="15"
            stroke="#525252"
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
        </>
      )}
      <path
        d="M23 19C17.5 14.5 13 14.5 10.5 17.5"
        stroke="#FFA16C"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M26 16C23 11.5 18.5 10.5 15.5 12"
        stroke="#FFBC94"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse
        cx="45.5"
        cy="45.5"
        rx="5"
        ry="3.2"
        transform="rotate(-18 45.5 45.5)"
        fill="#FF7E4F"
      />
      <ellipse
        cx="42"
        cy="50.5"
        rx="4.6"
        ry="3"
        transform="rotate(24 42 50.5)"
        fill="#FFA16C"
      />
      <path
        d="M23.5 19.5C33.5 16.5 45 21 47 31.5C48.5 39.5 42.5 47.5 35 48C30.8 48.3 29 44.8 31.2 42C34 39 35.5 36 34.5 32.2C33.4 28.5 29.5 27.5 25.5 29.5C21.5 31.5 17.2 29.2 17.2 25C17.2 22 19.8 20.6 23.5 19.5Z"
        fill="#FFA16C"
      />
      <path
        d="M36 22.5C38.5 24.5 40 26.8 40.6 29.2"
        stroke="#FF7E4F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M41.2 31.8C42 34.5 41.4 37.2 39.8 39.6"
        stroke="#FF7E4F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse
        cx="25.8"
        cy="25.8"
        rx="2.6"
        ry="1.45"
        fill="#FF6B7A"
        fillOpacity="0.72"
      />
    </svg>
  );
}

/**
 * Minimal eyeless moe Whale — chubby rounded dome whale in Fey Signal blue,
 * tiny 2-droplet water spout, stubby flipper, soft belly, and rosy cheek pill.
 */
export function MoeWhaleIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Moe whale icon"
    >
      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill="#131313" />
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
        </>
      )}
      {/* Cute twin water spout droplets */}
      <path
        d="M27.5 19.5C27.5 15.5 24.8 13.5 22.5 14"
        stroke="#B6D6FF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M30.5 19.5C30.5 15 33.4 13.2 35.8 14"
        stroke="#B6D6FF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Chubby rounded whale body (eyeless) */}
      <path
        d="M13 37C13 26.5 20.5 21 30.5 21C40 21 44.5 27.5 45.5 34.5C47.5 34.2 50 32.5 51.5 29.8C53.2 31.5 53.2 34.8 51 36.8C53.5 37.8 54 40.8 51.5 42.5C49 44.2 46 42.8 44.2 41.2C41.2 45.5 35.5 47.5 27.5 47.5C18.5 47.5 13 43.8 13 37Z"
        fill="#479FFA"
      />
      {/* Soft pale belly */}
      <path
        d="M16.5 42C20.5 44.2 27.5 44.5 34 42.6C31.5 46 25.5 47.2 20.5 45.8C18.5 45.2 17.2 43.8 16.5 42Z"
        fill="#B6D6FF"
        fillOpacity="0.65"
      />
      {/* Tiny stubby flipper */}
      <ellipse
        cx="31.5"
        cy="40.8"
        rx="4.2"
        ry="2.4"
        transform="rotate(20 31.5 40.8)"
        fill="#2E7AD1"
      />
      {/* Soft kawaii blush pill (eyeless) */}
      <ellipse
        cx="21.5"
        cy="36.2"
        rx="2.9"
        ry="1.6"
        fill="#FF8AA0"
        fillOpacity="0.82"
      />
    </svg>
  );
}

/**
 * Minimal eyeless moe Baby Shark — chubby silhouette for Sniper Shark / Toxic Trap alerts.
 */
export function MoeSharkIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Moe shark icon"
    >
      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill="#131313" />
          <rect
            x="1"
            y="1"
            width="62"
            height="62"
            rx="15"
            stroke="#E06C75"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </>
      )}
      {/* Cute rounded dorsal fin */}
      <path
        d="M28 24.5C29.5 17.5 34.5 15.5 37 17.5C36 20.5 36.2 23 37.5 25Z"
        fill="#E06C75"
      />
      {/* Chubby baby shark body (eyeless) */}
      <path
        d="M12.5 35.5C13.5 27.5 21 23 31 23.5C38.5 24 43.2 28.2 45.8 32.5C48.5 30.5 51.5 27.5 53 26C53.6 29.8 52.2 33.4 49.5 35.2C52 37.2 53 40.5 51.5 43C49.2 42 46.8 39.8 45 38.2C41.8 43 35.2 45.5 26.8 45.5C18.2 45.5 11.8 41.2 12.5 35.5Z"
        fill="#E06C75"
      />
      {/* Soft pale underbelly */}
      <path
        d="M15.8 39.8C20.5 42.5 28.5 42.6 35 40.6C32.5 44 26 45.2 20.5 43.8C18.2 43.2 16.6 41.6 15.8 39.8Z"
        fill="#F6D0D3"
        fillOpacity="0.65"
      />
      {/* Tiny stubby side fin */}
      <ellipse
        cx="31"
        cy="39.5"
        rx="4"
        ry="2.1"
        transform="rotate(22 31 39.5)"
        fill="#B94E58"
      />
      {/* Subtle kawaii blush pill */}
      <ellipse
        cx="21"
        cy="34.8"
        rx="2.6"
        ry="1.4"
        fill="#FFA16C"
        fillOpacity="0.78"
      />
    </svg>
  );
}

/**
 * Minimal eyeless moe Sea Turtle — rounded geometric shell in Fey Growth green
 * for Krill Shield Armed & Jupiter Shield Passed.
 */
export function MoeTurtleIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Moe turtle shield icon"
    >
      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill="#131313" />
          <rect
            x="1"
            y="1"
            width="62"
            height="62"
            rx="15"
            stroke="#4EBE96"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </>
      )}
      {/* Tiny stubby flippers */}
      <ellipse
        cx="25"
        cy="44.5"
        rx="4.2"
        ry="2.5"
        transform="rotate(-20 25 44.5)"
        fill="#399976"
      />
      <ellipse
        cx="41.5"
        cy="44.5"
        rx="4.2"
        ry="2.5"
        transform="rotate(18 41.5 44.5)"
        fill="#399976"
      />
      {/* Chubby round head (eyeless) */}
      <circle cx="17.5" cy="36.5" r="6.8" fill="#6FD4B0" />
      {/* Plump dome shell */}
      <path
        d="M20.5 39C20.5 27.5 27.2 21 35.5 21C43.8 21 49.5 27.5 49.5 39C49.5 41.8 47 43.2 44 43.2H26C23 43.2 20.5 41.8 20.5 39Z"
        fill="#4EBE96"
      />
      {/* Minimal geometric shell arc */}
      <path
        d="M27.5 31.5C30.5 27.5 39.5 27.5 42.5 31.5"
        stroke="#2B7D60"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M24 39H46"
        stroke="#2B7D60"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Soft kawaii blush pill on cheek (eyeless) */}
      <ellipse
        cx="16.2"
        cy="38.2"
        rx="2.2"
        ry="1.25"
        fill="#FF8AA0"
        fillOpacity="0.8"
      />
    </svg>
  );
}
