# Krill 🦐 — Copy-Trade Reality Check & Whale Forensics for Solana

> **Audit any Solana whale before you copy-trade.** Deterministic latency-decay simulation, pool-depth slippage modeling, AI Whale Autopsy, and live Jupiter execution guardrails — powered by **CoinGecko API**.

- **Live App:** [https://krillbill.vercel.app](https://krillbill.vercel.app)
- **Track:** Superteam Earn × CoinGecko Solana Hackathon — *Long Tail: Trading & Financial Markets with CoinGecko Data*
- **Core Rule:** **CoinGecko + Jupiter compute 100% of the numbers deterministically.** AI never fabricates math — it sits strictly on top of verified JSON telemetry to classify whale behavior and generate executable risk guardrails.

---

## Why Krill?

Copy-trading bots show a whale's raw PnL, not **your** PnL when you enter 10–60 seconds late into a thin Solana DEX pool. A whale making `+$40k` on a meme launch often turns into a `-60%` trap for followers due to block-delay price drift and pool-depth slippage.

**Krill** audits any Solana wallet on demand and answers one question before you risk capital:
> *"If I mirror this whale at `+5s / +15s / +30s / +60s` delay with my clip size, does any alpha survive?"*

---

## Key Features

1. **Live Trending Whale Discovery (`/api/discover`)**
   - Pulls live trending Solana pools and their top traders from CoinGecko Onchain API, ranked by realized PnL.
2. **Deterministic Latency-Decay & Copyability Engine (`/api/audit`, `src/lib/quant/copyEngine.ts`)**
   - Replays up to 100 recent Solana DEX swaps against real pool reserves and 1-minute OHLCV candles.
   - Interactive **Entry Latency (`0s → 60s`)** and **Clip Size (`$50 → $25,000`)** sliders update Whale vs. Krill equity curves, slippage bps, and alpha retention in real time.
   - Transparent **0–100 Copyability Score** across 4 weighted pillars: Latency Decay, Pool Liquidity Depth, Hold Duration, and Win-Rate Consistency (`COPYABLE`, `CAUTION`, or `TOXIC_TRAP`).
3. **AI Whale Autopsy & Executable "Krill Shield" (`/api/autopsy`)**
   - Reads the verified JSON audit to classify the wallet into an ocean archetype: `SNIPER_SHARK`, `MOMENTUM_ORCA`, `EXIT_LIQUIDITY_BAIT`, or `DEEP_WATER_WHALE`.
   - Generates a concrete **Krill Shield** guardrail rulebook (`maxLatencySec`, `minPoolLiquidityUsd`, `maxClipUsd`, `maxSlippageBps`, `skipThinPools`).
   - Clicking **Apply Krill Shield** snaps the simulator sliders, filters the Trade Forensics table (showing which trades would have been **Mirrored** vs. **Blocked**), and enforces those limits inside the live Jupiter Guard.
   - Includes a grounded **Forensic Desk Q&A** pre-loaded with the wallet's verified audit metrics.
4. **Solana Wallet Connect & Live Jupiter Execution Guard (`/api/jupiter-guard`, `/api/jupiter-swap`, `/api/wallet-balance`)**
   - Connect **Phantom** or **Solflare** (or launch **Demo Wallet** mode with 1 click) to inspect live SOL/USDC balances or run **Audit My Wallet**.
   - Inspects a whale's live Solana token holdings, fetches a real-time **Jupiter Swap API v1** quote, checks price impact & liquidity against the active Krill Shield, and lets you execute a guarded swap or open the pre-filled Jupiter link.

---

## How CoinGecko API Is Used

All market and onchain telemetry is fetched server-side via `src/lib/coingecko.ts` (with in-memory TTL caching to respect rate limits and batch pool/token lookups):

| Endpoint | Purpose in Krill |
|---|---|
| `GET /onchain/networks/solana/trending_pools` | Discovers active Solana DEX pools |
| `GET /onchain/networks/solana/tokens/{token}/top_traders` | Surfaces live top-PnL whale wallets per trending token |
| `GET /onchain/networks/solana/wallets/{wallet}/trades` | Fetches up to 100 recent Solana DEX swaps with timestamps, prices, volumes, and pool addresses |
| `GET /onchain/wallets/{wallet}/balances?networks=solana` | Loads current open Solana token holdings for Jupiter Guard checks |
| `GET /onchain/networks/solana/pools/multi/{addresses}` | Batch-fetches pool liquidity reserves (`reserve_in_usd`) & DEX metadata (up to 30 pools/call) |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | Batch-resolves token symbols and metadata |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute` | Supplies 1-minute candle volatility/drift for deterministic latency-decay modeling |

*Market & onchain data powered by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## How Solana Is Used

- **Onchain Forensics:** Audits any valid base58 Solana wallet address (`32–44` chars) across Raydium, Meteora, Orca, PumpSwap, and other Solana DEX pools.
- **Wallet Integration:** `@solana/wallet-adapter-react` + Phantom/Solflare adapters + live Mainnet RPC balance queries (`SOL` & `USDC` SPL token accounts) via `@solana/web3.js`.
- **Execution Bridge:** Live **Jupiter Swap API v1** (`/swap/v1/quote` & `/swap/v1/swap`) computes real-time route plans, price impact %, and unsigned Versioned Transactions gated by Krill Shield risk limits.

---

## How DeepSeek / LLM AI Is Used

- Implemented in `src/lib/deepseek.ts` via an OpenAI-compatible client (supports DeepSeek API or OpenRouter).
- **Zero hallucinated math:** The prompt only receives deterministic JSON computed from CoinGecko and Jupiter.
- Outputs structured JSON (`archetype`, `headline`, `verdict`, `keyFindings`, `krillShield`) with a resilient parser fallback so the UI never crashes if an upstream model is rate-limited.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **Charts & UI:** Recharts, Lucide React
- **Solana:** `@solana/web3.js`, `@solana/wallet-adapter-react`, `@solana/wallet-adapter-wallets`, Jupiter Swap API v1
- **Data & AI:** CoinGecko Pro API (Onchain Solana endpoints), DeepSeek / OpenRouter via `openai` SDK
- **Deployment:** Vercel (`https://krillbill.vercel.app`)

---

## Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/ad-dan/krill.git
cd krill
pnpm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your API keys (never commit `.env.local`):
```bash
cp .env.example .env.local
```

Required variables (see [`.env.example`](.env.example)):
- `COINGECKO_API_KEY` & `COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3`
- `JUPITER_API_KEY`
- `LLM_API_KEY`, `LLM_BASE_URL`, `DEEPSEEK_MODEL`, `LLM_MODEL`
- `NEXT_PUBLIC_SOLANA_RPC_URL` & `SOLANA_RPC_URL`

### 3. Run Locally
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) (landing) or [http://localhost:3000/app](http://localhost:3000/app) (terminal).

### 4. Production Build
```bash
pnpm build
```

---

## Architecture Overview

```text
src/
├── app/
│   ├── page.tsx                    # Landing page + CoinGecko attribution
│   ├── app/page.tsx                # Main Krill Forensics Terminal
│   └── api/
│       ├── discover/route.ts       # Live trending Solana whales (CoinGecko)
│       ├── audit/route.ts          # Full wallet audit + latency decay engine
│       ├── autopsy/route.ts        # AI Whale Autopsy + Krill Shield + Q&A
│       ├── jupiter-guard/route.ts  # Live Jupiter quote + guardrail check
│       ├── jupiter-swap/route.ts   # Guarded Jupiter swap tx builder
│       └── wallet-balance/route.ts # Live Solana RPC SOL/USDC balance
├── components/
│   ├── WhalePicker.tsx             # Address search + Wallet Connect + Live Whales
│   ├── EquityDecayChart.tsx        # Whale vs. Krill chart + Latency/Clip sliders
│   ├── CopyabilityCard.tsx         # 0–100 Copyability Score & risk breakdown
│   ├── DeepSeekAutopsy.tsx         # Archetype, forensic memo, Krill Shield & Q&A
│   ├── TradeForensicsTable.tsx     # Per-trade fill vs. Krill fill + Shield filter
│   └── JupiterGuardPanel.tsx       # Open holdings + live Jupiter quote/execution
└── lib/
    ├── coingecko.ts                # Cached CoinGecko Pro API client
    ├── jupiter.ts                  # Jupiter Swap API v1 client
    ├── deepseek.ts                 # AI Whale Autopsy + Krill Shield client
    ├── solana.ts                   # Solana RPC balance helpers
    └── quant/copyEngine.ts         # Deterministic latency-decay & scoring engine
```

---

## Attribution

Market & onchain data powered by [CoinGecko API](https://www.coingecko.com/en/api). Live Solana swap quotes powered by [Jupiter](https://jup.ag).
