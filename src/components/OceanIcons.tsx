import React, { useId } from 'react';

interface IconProps {
  size?: number;
  framed?: boolean;
  className?: string;
}

/**
 * Precision geometric Krill (brand mark) — segmented ember carapace plates,
 * twin signal antennae, and split chevron tail fluke.
 */
export function MoeKrillIcon({
  size = 36,
  framed = true,
  className = '',
}: IconProps) {
  const uid = useId().replace(/:/g, '');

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
      <defs>
        <linearGradient
          id={`krill-grad-${uid}`}
          x1="14"
          y1="14"
          x2="50"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFD9A8" />
          <stop offset="48%" stopColor="#FFA16C" />
          <stop offset="100%" stopColor="#FF5A26" />
        </linearGradient>
        <linearGradient
          id={`krill-tail-${uid}`}
          x1="22"
          y1="44"
          x2="38"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF884D" />
          <stop offset="100%" stopColor="#F43F2E" />
        </linearGradient>
        <radialGradient
          id={`krill-bg-${uid}`}
          cx="32"
          cy="26"
          r="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2A1710" />
          <stop offset="100%" stopColor="#0E0C0B" />
        </radialGradient>
        <linearGradient
          id={`krill-stroke-${uid}`}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFD9A8" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FF6A2B" stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill={`url(#krill-bg-${uid})`} />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={`url(#krill-stroke-${uid})`}
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Twin signal antennae */}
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
        strokeOpacity="0.85"
      />

      {/* Plate 1: Head & rostrum carapace */}
      <path
        d="M14.8 24.4C18.2 17.4 29.8 14.4 39.8 18.2L34.2 26.8C28.2 24.8 22.8 26.2 19.6 29.2L14.8 24.4Z"
        fill={`url(#krill-grad-${uid})`}
      />

      {/* Plate 2: Upper-mid segmented carapace */}
      <path
        d="M42.4 20C47.8 24 50.6 29.8 49.5 36.2L39.8 35C40.4 31.8 39 29.2 36.4 27.8L42.4 20Z"
        fill={`url(#krill-grad-${uid})`}
      />

      {/* Plate 3: Lower segmented carapace */}
      <path
        d="M48.6 38.8C46.8 44.4 42.6 48.6 37 50.4L33.8 42C36.6 41 38.4 39.4 39.2 37.5L48.6 38.8Z"
        fill={`url(#krill-grad-${uid})`}
      />

      {/* Split geometric chevron tail fluke */}
      <path
        d="M32.4 42.8L22.5 44.2L26.2 47.8L34.2 46.8L32.4 42.8Z"
        fill={`url(#krill-tail-${uid})`}
      />
      <path
        d="M35.2 49.6L26.2 53.8L22.8 50.6L32.8 48.8L35.2 49.6Z"
        fill="#FFA16C"
      />
    </svg>
  );
}

/**
 * Precision geometric Whale — architectural Fey Signal blue silhouette with
 * faceted belly seam, angular tail fluke, and twin signal spout arcs.
 */
export function MoeWhaleIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Geometric whale icon"
    >
      <defs>
        <linearGradient
          id={`whale-grad-${uid}`}
          x1="12"
          y1="20"
          x2="52"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#94C8FF" />
          <stop offset="45%" stopColor="#479FFA" />
          <stop offset="100%" stopColor="#1E60B8" />
        </linearGradient>
        <radialGradient
          id={`whale-bg-${uid}`}
          cx="32"
          cy="26"
          r="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0E1C2D" />
          <stop offset="100%" stopColor="#0D0E10" />
        </radialGradient>
        <linearGradient
          id={`whale-stroke-${uid}`}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#94C8FF" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#479FFA" stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill={`url(#whale-bg-${uid})`} />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={`url(#whale-stroke-${uid})`}
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Twin signal water spout arcs */}
      <path
        d="M27.5 19.2C27.2 15.2 24.8 13.2 21.8 13.8"
        stroke="#B6D6FF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M31 19.2C31.3 15.2 33.7 13.2 36.7 13.8"
        stroke="#7CC0FF"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Main architectural dorsal body */}
      <path
        d="M11.5 36.5C11.5 26 19.2 21.2 29.8 21.2C38.4 21.2 43.2 26.8 45.2 34.8L38.6 37.8C32.5 39.8 21 40.4 13.2 38.6C12 38.2 11.5 37.4 11.5 36.5Z"
        fill={`url(#whale-grad-${uid})`}
      />

      {/* Precision-cut faceted underbelly plate */}
      <path
        d="M14.2 41.2C21.4 42.6 31.8 42.2 38.2 40.2L35.2 44.6C29.4 46.8 20.6 46.8 15.4 43.8C14.5 43.2 14 42.2 14.2 41.2Z"
        fill="#B6D6FF"
        fillOpacity="0.82"
      />

      {/* Swept geometric pectoral fin */}
      <path
        d="M28.2 44.4L34.4 43.2L31.4 49.4L26.2 48.2L28.2 44.4Z"
        fill="#2E7AD1"
      />

      {/* Sharp twin tail fluke separated by clean negative space */}
      <path
        d="M46.6 34.4L53.2 27.6L52.6 34.8L46.6 36.6V34.4Z"
        fill="#7CC0FF"
      />
      <path
        d="M46.6 37.6L53.4 40.2L51.2 44.6L44.2 40L46.6 37.6Z"
        fill={`url(#whale-grad-${uid})`}
      />
    </svg>
  );
}

/**
 * Precision geometric Shark — razor-sharp apex silhouette in Fey Negative rose
 * with swept dorsal fin, precision gill cuts, and asymmetric crescent tail.
 */
export function MoeSharkIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Geometric shark icon"
    >
      <defs>
        <linearGradient
          id={`shark-grad-${uid}`}
          x1="10"
          y1="18"
          x2="54"
          y2="46"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFB4BC" />
          <stop offset="48%" stopColor="#E06C75" />
          <stop offset="100%" stopColor="#A63442" />
        </linearGradient>
        <radialGradient
          id={`shark-bg-${uid}`}
          cx="32"
          cy="26"
          r="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#2A1216" />
          <stop offset="100%" stopColor="#0E0B0C" />
        </radialGradient>
        <linearGradient
          id={`shark-stroke-${uid}`}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFB4BC" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#E06C75" stopOpacity="0.34" />
        </linearGradient>
      </defs>

      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill={`url(#shark-bg-${uid})`} />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={`url(#shark-stroke-${uid})`}
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Swept razor dorsal fin */}
      <path
        d="M27.5 23.4L36.2 14.8L35 23.8L27.5 23.4Z"
        fill="#FFB4BC"
      />

      {/* Torpedo predator torso */}
      <path
        d="M10 34.8C15.6 27.4 24.8 24.6 34.4 25.4C39.6 25.9 43.4 29.2 46.6 33.4L46.4 35.8C42.6 39.2 35.8 41.8 26.8 41.8C19.4 41.8 13.4 39.2 10 34.8Z"
        fill={`url(#shark-grad-${uid})`}
      />

      {/* Precision negative-space gill slits */}
      <path
        d="M24.2 31.2L22.6 36.8M27.8 31.2L26.2 36.8M31.4 31.4L29.8 36.6"
        stroke="#160B0D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Swept pectoral fin */}
      <path
        d="M25.6 43.2L33.4 42.8L30.8 49.4L25.4 47.8L25.6 43.2Z"
        fill="#B94E58"
      />

      {/* Asymmetric crescent apex tail */}
      <path
        d="M48 33L54.2 22.4L51.8 34.4L53.8 43.8L47.4 36.2L48 33Z"
        fill={`url(#shark-grad-${uid})`}
      />
    </svg>
  );
}

/**
 * Precision geometric Sea Turtle / Shield — top-down hexagonal armored carapace
 * in Fey Growth green, doubling as the Krill Shield safety emblem.
 */
export function MoeTurtleIcon({
  size = 44,
  framed = true,
  className = '',
}: IconProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Geometric turtle shield icon"
    >
      <defs>
        <linearGradient
          id={`turtle-grad-${uid}`}
          x1="16"
          y1="14"
          x2="48"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#9CEAD0" />
          <stop offset="50%" stopColor="#4EBE96" />
          <stop offset="100%" stopColor="#247A5C" />
        </linearGradient>
        <radialGradient
          id={`turtle-bg-${uid}`}
          cx="32"
          cy="26"
          r="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0E261E" />
          <stop offset="100%" stopColor="#0B0E0D" />
        </radialGradient>
        <linearGradient
          id={`turtle-stroke-${uid}`}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#9CEAD0" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#4EBE96" stopOpacity="0.34" />
        </linearGradient>
      </defs>

      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill={`url(#turtle-bg-${uid})`} />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={`url(#turtle-stroke-${uid})`}
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Geometric head */}
      <path
        d="M32 10.5L36.2 14.5L34.6 18.2H29.4L27.8 14.5L32 10.5Z"
        fill="#9CEAD0"
      />

      {/* Swept hydrofoil front flippers */}
      <path
        d="M19.8 24.2L11 27.6L13.4 33.4L19.4 30.8L19.8 24.2Z"
        fill="#4EBE96"
      />
      <path
        d="M44.2 24.2L53 27.6L50.6 33.4L44.6 30.8L44.2 24.2Z"
        fill="#4EBE96"
      />

      {/* Compact rear stabilizers */}
      <path
        d="M21.4 43.2L15.8 48.2L19.4 51.6L24.4 47.4L21.4 43.2Z"
        fill="#2E8A6A"
      />
      <path
        d="M42.6 43.2L48.2 48.2L44.6 51.6L39.6 47.4L42.6 43.2Z"
        fill="#2E8A6A"
      />

      {/* Hexagonal armored shield shell */}
      <path
        d="M32 20.2L42.6 26.2V39.2L32 47.2L21.4 39.2V26.2L32 20.2Z"
        fill={`url(#turtle-grad-${uid})`}
      />

      {/* Precision negative-space shield facet lines */}
      <path
        d="M32 25.4L37.4 29V36.4L32 40.4L26.6 36.4V29L32 25.4Z"
        stroke="#0D1F18"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M32 20.2V25.4M42.6 26.2L37.4 29M42.6 39.2L37.4 36.4M32 47.2V40.4M21.4 39.2L26.6 36.4M21.4 26.2L26.6 29"
        stroke="#0D1F18"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
