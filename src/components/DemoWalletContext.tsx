'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import type { ExecutionReceipt, WalletBalancesResponse } from '@/lib/types';

export const INITIAL_DEMO_SOL = 10;
export const INITIAL_DEMO_USDC = 1000;
const STORAGE_KEY = 'krill_demo_wallet_v1';

interface PersistedDemoState {
  active: boolean;
  solBalance: number;
  usdcBalance: number;
  receipts: ExecutionReceipt[];
}

interface DemoWalletContextValue {
  // Active mode
  walletMode: 'REAL' | 'DEMO' | 'NONE';
  realAddress: string | null;
  demoActive: boolean;

  // Balances for whichever wallet is active
  solBalance: number;
  usdcBalance: number;
  solPriceUsd: number | null;
  balancesLoading: boolean;
  balancesError: string | null;

  // Controls
  enableDemoWallet: () => void;
  disableDemoWallet: () => void;
  resetDemoWallet: () => void;
  refreshRealBalances: () => Promise<void>;

  // Execution receipts (paper + live session receipts)
  receipts: ExecutionReceipt[];
  recordPaperExecution: (receipt: ExecutionReceipt) => void;
  recordLiveExecution: (receipt: ExecutionReceipt) => void;
}

const DemoWalletContext = createContext<DemoWalletContextValue | null>(null);

export function DemoWalletProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { publicKey, connected } = useWallet();
  const realAddress = connected && publicKey ? publicKey.toBase58() : null;

  const [demoActive, setDemoActive] = useState(false);
  const [demoSolBalance, setDemoSolBalance] = useState(INITIAL_DEMO_SOL);
  const [demoUsdcBalance, setDemoUsdcBalance] = useState(INITIAL_DEMO_USDC);
  const [receipts, setReceipts] = useState<ExecutionReceipt[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [realSolBalance, setRealSolBalance] = useState(0);
  const [realUsdcBalance, setRealUsdcBalance] = useState(0);
  const [solPriceUsd, setSolPriceUsd] = useState<number | null>(null);
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [balancesError, setBalancesError] = useState<string | null>(null);

  // Hydrate persisted demo state from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
        if (typeof parsed.active === 'boolean') setDemoActive(parsed.active);
        if (
          typeof parsed.solBalance === 'number' &&
          Number.isFinite(parsed.solBalance)
        ) {
          setDemoSolBalance(parsed.solBalance);
        }
        if (
          typeof parsed.usdcBalance === 'number' &&
          Number.isFinite(parsed.usdcBalance)
        ) {
          setDemoUsdcBalance(parsed.usdcBalance);
        }
        if (Array.isArray(parsed.receipts)) {
          setReceipts(parsed.receipts.slice(0, 20));
        }
      }
    } catch {
      // Ignore storage parse failures
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist demo wallet state
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedDemoState = {
        active: demoActive,
        solBalance: demoSolBalance,
        usdcBalance: demoUsdcBalance,
        receipts: receipts.slice(0, 20),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, demoActive, demoSolBalance, demoUsdcBalance, receipts]);

  // Real wallet takes precedence — auto-exit demo mode if a real wallet connects
  useEffect(() => {
    if (realAddress && demoActive) {
      setDemoActive(false);
    }
  }, [realAddress, demoActive]);

  const refreshRealBalances = useCallback(async () => {
    if (!realAddress) {
      setRealSolBalance(0);
      setRealUsdcBalance(0);
      setBalancesError(null);
      return;
    }

    setBalancesLoading(true);
    setBalancesError(null);
    try {
      const res = await fetch(
        `/api/wallet-balance?address=${encodeURIComponent(realAddress)}`,
        { cache: 'no-store' }
      );
      const data = (await res.json()) as WalletBalancesResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load wallet balances.');
      }
      setRealSolBalance(data.solBalance);
      setRealUsdcBalance(data.usdcBalance);
      if (data.solPriceUsd > 0) {
        setSolPriceUsd(data.solPriceUsd);
      }
    } catch (err) {
      setBalancesError(
        err instanceof Error ? err.message : 'Unable to fetch balances.'
      );
    } finally {
      setBalancesLoading(false);
    }
  }, [realAddress]);

  useEffect(() => {
    if (realAddress) {
      void refreshRealBalances();
    } else {
      setRealSolBalance(0);
      setRealUsdcBalance(0);
      setBalancesError(null);
    }
  }, [realAddress, refreshRealBalances]);

  const enableDemoWallet = useCallback(() => {
    if (!realAddress) {
      setDemoActive(true);
    }
  }, [realAddress]);

  const disableDemoWallet = useCallback(() => {
    setDemoActive(false);
  }, []);

  const resetDemoWallet = useCallback(() => {
    setDemoSolBalance(INITIAL_DEMO_SOL);
    setDemoUsdcBalance(INITIAL_DEMO_USDC);
    setReceipts((prev) => prev.filter((r) => r.mode !== 'PAPER'));
  }, []);

  const recordPaperExecution = useCallback((receipt: ExecutionReceipt) => {
    if (receipt.inputAsset === 'SOL') {
      setDemoSolBalance((prev) =>
        Math.max(0, Number((prev - receipt.inputAmountUi).toFixed(6)))
      );
    } else {
      setDemoUsdcBalance((prev) =>
        Math.max(0, Number((prev - receipt.inputAmountUi).toFixed(2)))
      );
    }
    setReceipts((prev) => [receipt, ...prev].slice(0, 20));
  }, []);

  const recordLiveExecution = useCallback((receipt: ExecutionReceipt) => {
    setReceipts((prev) => [receipt, ...prev].slice(0, 20));
  }, []);

  const walletMode: 'REAL' | 'DEMO' | 'NONE' = realAddress
    ? 'REAL'
    : demoActive
      ? 'DEMO'
      : 'NONE';

  const value = useMemo<DemoWalletContextValue>(
    () => ({
      walletMode,
      realAddress,
      demoActive: walletMode === 'DEMO',
      solBalance: walletMode === 'REAL' ? realSolBalance : demoSolBalance,
      usdcBalance: walletMode === 'REAL' ? realUsdcBalance : demoUsdcBalance,
      solPriceUsd,
      balancesLoading,
      balancesError,
      enableDemoWallet,
      disableDemoWallet,
      resetDemoWallet,
      refreshRealBalances,
      receipts,
      recordPaperExecution,
      recordLiveExecution,
    }),
    [
      walletMode,
      realAddress,
      realSolBalance,
      demoSolBalance,
      realUsdcBalance,
      demoUsdcBalance,
      solPriceUsd,
      balancesLoading,
      balancesError,
      enableDemoWallet,
      disableDemoWallet,
      resetDemoWallet,
      refreshRealBalances,
      receipts,
      recordPaperExecution,
      recordLiveExecution,
    ]
  );

  return (
    <DemoWalletContext.Provider value={value}>
      {children}
    </DemoWalletContext.Provider>
  );
}

export function useDemoWallet(): DemoWalletContextValue {
  const ctx = useContext(DemoWalletContext);
  if (!ctx) {
    throw new Error('useDemoWallet must be used inside DemoWalletProvider');
  }
  return ctx;
}
