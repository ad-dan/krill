import React from 'react';
import { MoeKrillIcon } from '@/components/OceanIcons';

interface KrillLogoProps {
  className?: string;
  size?: number;
}

export function KrillLogo({ className = '', size = 34 }: KrillLogoProps) {
  return <MoeKrillIcon size={size} framed className={className} />;
}
