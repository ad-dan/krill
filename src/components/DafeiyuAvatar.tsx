import React from 'react';
import Image from 'next/image';

export type DafeiyuPose =
  | 'happy'
  | 'speaking'
  | 'thinking'
  | 'angry'
  | 'surprised'
  | 'sleeping'
  | 'greeting'
  | 'helmet';

interface DafeiyuAvatarProps {
  pose: DafeiyuPose;
  size?: number;
  alt?: string;
  framed?: boolean;
  className?: string;
}

const POSE_LABELS: Record<DafeiyuPose, string> = {
  happy: 'Big Fat Fish — Copyable',
  speaking: 'Big Fat Fish — Forensic Desk',
  thinking: 'Big Fat Fish — Analyzing',
  angry: 'Big Fat Fish — Toxic Trap',
  surprised: 'Big Fat Fish — Alert',
  sleeping: 'Big Fat Fish — Standby',
  greeting: 'Big Fat Fish — Welcome',
  helmet: 'Big Fat Fish — Krill Shield Armed',
};

export function DafeiyuAvatar({
  pose,
  size = 52,
  alt,
  framed = true,
  className = '',
}: DafeiyuAvatarProps) {
  const src = `/dafeiyu/${pose}.png`;
  const label = alt || POSE_LABELS[pose];

  if (!framed) {
    return (
      <Image
        src={src}
        alt={label}
        width={size}
        height={size}
        unoptimized
        className={`shrink-0 object-contain select-none ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden rounded-full border border-[#525252]/70 bg-[#131313] flex items-center justify-center p-1 ${className}`}
    >
      <Image
        src={src}
        alt={label}
        width={size - 6}
        height={size - 6}
        unoptimized
        className="h-full w-full object-contain select-none"
      />
    </div>
  );
}
