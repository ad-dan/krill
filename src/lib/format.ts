// Deterministic formatting utilities for the Krill Terminal (all tabular numerals)

export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

export function formatUsd(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '$0.00';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (compact) {
    if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }

  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: abs >= 1000 ? 0 : 2,
    maximumFractionDigits: abs >= 1000 ? 0 : 2,
  })}`;
}

export function formatSignedUsd(value: number, compact = false): string {
  if (!Number.isFinite(value) || value === 0) return '$0.00';
  const formatted = formatUsd(Math.abs(value), compact);
  return value > 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatTokenPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 100) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(3)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  if (price >= 0.0001) return `$${price.toFixed(6)}`;
  return `$${price.toExponential(2)}`;
}

export function formatPct(value: number, signed = false): string {
  if (!Number.isFinite(value)) return '0.0%';
  const prefix = signed && value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(1)}%`;
}

export function formatBps(bps: number): string {
  if (!Number.isFinite(bps)) return '0 bps';
  const rounded = Math.round(bps);
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded} bps`;
}

export function formatHoldMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '< 1m';
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))}s`;
  if (minutes < 60) return `${minutes.toFixed(1)}m`;
  if (minutes < 1440) return `${(minutes / 60).toFixed(1)}h`;
  return `${(minutes / 1440).toFixed(1)}d`;
}

export function formatShortTimestamp(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) return '—';
  const d = new Date(unixSeconds * 1000);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
