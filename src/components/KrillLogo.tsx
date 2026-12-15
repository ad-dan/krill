import React from 'react';
import { MoeKrillIcon } from '@/components/OceanIcons';

interface KrillLogoProps {
  className?: string;
  size?: number;
  framed?: boolean;
}

export function KrillLogo({
  className = '',
  size = 34,
  framed = true,
}: KrillLogoProps) {
  return <MoeKrillIcon size={size} framed={framed} className={className} />;
}
