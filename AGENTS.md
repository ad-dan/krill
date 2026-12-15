# AGENTS.md — Krill

> Compact architecture, verified APIs, and conventions for **Krill** (CoinGecko Solana Hackathon).

## 1. Project Overview
- **App:** **Krill** — *Copy-Trade Reality Check & Whale Forensics for Solana.*
- **Track:** Superteam Earn — *Long Tail: Trading & Financial Markets with CoinGecko Data*.
- **Judging Lens:** *"Are the numbers right, and is the risk handled?"* (No need to show profits; never fabricate numbers.)
- **Core Rule:** **CoinGecko + Jupiter compute 100% of the numbers deterministically.** AI (DeepSeek / OpenRouter "Big Fat Fish" Whale Autopsy) sits **only** on top of verified JSON metrics to classify whale archetypes, explain risks, and generate executable **Krill Shield** guardrails.
- **Submission Requirements:** Live app, public GitHub repo, `.env.example` (NEVER commit `.env.local` or keys), CoinGecko API attribution wherever data is displayed, meaningful Solana integration (onchain data + wallet connect + Jupiter quotes/swap links).

## 2. Stack & Environment
- **Framework:** Next.js 16 (App Router, `src/`), React 19, TypeScript, Tailwind CSS v4, `pnpm`.
- **Installed Packages:** `lucide-react`, `recharts`, `openai`, `@solana/web3.js`, `@solana/wallet-adapter-base`, `@solana/wallet-adapter-react`, `@solana/wallet-adapter-react-ui`, `@solana/wallet-adapter-wallets`.
- **Env Vars (already populated in `.env.local`, template in `.env.example`):**
  - `COINGECKO_API_KEY` + `COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3` (Analyst+ Pro API, header: `x-cg-pro-api-key`)
  - `JUPITER_API_KEY` (header: `x-api-key`, endpoint: `https://api.jup.ag/swap/v1/quote`)
  - `LLM_API_KEY` + `LLM_BASE_URL=https://openrouter.ai/api/v1` + `DEEPSEEK_MODEL` + `LLM_MODEL`
  - `NEXT_PUBLIC_SOLANA_RPC_URL` + `SOLANA_RPC_URL`

## 3. Verified Live APIs & Gotchas (Smoke-Tested)
All external API calls MUST run server-side in `src/app/api/*` (never expose keys to the browser).

| Service | Endpoint | Verified Status & Notes |
|---|---|---|
| CoinGecko | `GET /onchain/networks/solana/trending_pools?page=1` | **200 OK** (20 pools). Extract `attributes.address` (pool) and `relationships.base_token.data.id` (strip `solana_`). |
| CoinGecko | `GET /onchain/networks/solana/tokens/{token}/top_traders?traders=5` | **200 OK**. `data.attributes.traders[]`: `address`, `realized_pnl_usd`, `unrealized_pnl_usd`, `average_buy_price_usd`, `average_sell_price_usd`, `total_buy_count`, `total_sell_count`, `total_buy_usd`, `total_sell_usd`. |
| CoinGecko | `GET /onchain/networks/solana/wallets/{wallet}/trades` | **200 OK** (up to 100 trades). `data[].attributes`: `pool_address`, `pool_dex`, `block_number`, `block_timestamp`, `tx_hash`, `kind` (`buy`/`sell`), `from_token_address`, `to_token_address`, `from_token_amount`, `to_token_amount`, `price_from_in_usd`, `price_to_in_usd`, `volume_in_usd`, `is_anomalous`. |
| CoinGecko | `GET /onchain/wallets/{wallet}/balances?networks=solana` | **200 OK**. Returns current Solana token holdings. |
| CoinGecko | `GET /onchain/networks/solana/pools/{pool}/ohlcv/minute?aggregate=1&limit=100` | **200 OK**. `data.attributes.ohlcv_list`: `[timestamp, open, high, low, close, volume]`. |
| CoinGecko | `GET /onchain/networks/solana/pools/multi/{addresses}` | Batch-fetch pool reserve (`reserve_in_usd`) & fee/metadata for up to 30 pools in 1 call! |
| CoinGecko | `GET /onchain/wallets/{wallet}/pnl?networks=solana` | **GOTCHA: Can return 500 on Solana.** Treat as optional/non-blocking; compute realized & simulated PnL directly from `/wallets/{wallet}/trades`. |
| Jupiter | `GET https://api.jup.ag/swap/v1/quote?inputMint=...&outputMint=...&amount=...&slippageBps=50` | **200 OK** with `x-api-key`. Returns `outAmount`, `priceImpactPct`, `routePlan`. |
| OpenRouter LLM | `POST ${LLM_BASE_URL}/chat/completions` | **GOTCHA:** Current key has `$0.00` spend cap — use `:free` model (`meta/muse-ember-1.1:free`) by default; supports instant swap to `deepseek/deepseek-chat` or `https://api.deepseek.com/v1` if credits/DeepSeek key are added. |

## 4. Directory Structure & Modules
```text
src/
├── lib/
│   ├── types.ts                   # Shared TS interfaces across API & UI
│   ├── coingecko.ts               # Cached CoinGecko Pro API client
│   ├── jupiter.ts                 # Jupiter Swap Quote client
│   ├── deepseek.ts                # AI Whale Autopsy + Krill Shield client
│   └── quant/
│       └── copyEngine.ts          # Deterministic latency-decay & Copyability Score engine
├── app/
│   ├── api/
│   │   ├── discover/route.ts      # GET trending Solana whales from CG top_traders
│   │   ├── audit/route.ts         # POST full wallet audit + latency decay curves
│   │   ├── autopsy/route.ts       # POST AI Whale Autopsy + Krill Shield JSON
│   │   └── jupiter-guard/route.ts # POST live Jupiter quote & guardrail check
│   ├── layout.tsx                 # Dark ocean theme, fonts, Solana WalletProvider
│   ├── globals.css                # Tailwind v4 theme tokens
│   └── page.tsx                   # Main Krill Terminal page
└── components/
    ├── WalletProvider.tsx         # Solana Wallet Adapter provider (Phantom/Solflare)
    ├── WhalePicker.tsx            # Address input + Connect Wallet + Live Trending Whales
    ├── EquityDecayChart.tsx       # Recharts Whale vs. Krill curve + Latency/Clip sliders
    ├── CopyabilityCard.tsx        # 0-100 Score + transparent risk breakdown
    ├── DeepSeekAutopsy.tsx        # AI Archetype badge, memo, Krill Shield button + Q&A
    ├── TradeForensicsTable.tsx    # Per-trade fill vs. Krill simulated fill + Shield filter
    └── JupiterGuardPanel.tsx      # Open whale holdings + live Jupiter quote & swap link
```

## 5. Shared Core Types (`src/lib/types.ts`)
Keep `src/lib/types.ts` aligned with these shapes:
- `WhaleCandidate`: `{ address, tokenSymbol, tokenAddress, poolAddress, realizedPnlUsd, unrealizedPnlUsd, buyCount, sellCount, totalVolumeUsd }`
- `SimulatedTrade`: `{ txHash, timestamp, kind: 'buy' | 'sell', tokenAddress, tokenSymbol, poolAddress, poolDex, poolLiquidityUsd, whalePriceUsd, whaleVolumeUsd, krillFillPriceUsd, latencyDriftBps, slippageBps, totalDragBps, whalePnlUsd, krillPnlUsd, blockedByShield?: boolean }`
- `DecayPoint`: `{ latencySec: number, whalePnlUsd: number, krillPnlUsd: number, alphaRetentionPct: number, avgSlippageBps: number }`
- `CopyabilityBreakdown`: `{ score: number, latencyScore: number, liquidityScore: number, holdDurationScore: number, consistencyScore: number, medianHoldMinutes: number, thinPoolTradePct: number, verdict: 'COPYABLE' | 'CAUTION' | 'TOXIC_TRAP' }`
- `WalletAuditResponse`: `{ walletAddress, fetchedAt, summary: { totalTrades, matchedRoundTrips, whaleRealizedPnlUsd, krillRealizedPnlUsd, alphaDecayPct, winRatePct }, breakdown: CopyabilityBreakdown, decayCurve: DecayPoint[], equitySeries: { timestamp, label, whaleCumPnl, krillCumPnl }[], trades: SimulatedTrade[], holdings: { tokenAddress, symbol, balance, valueUsd, priceUsd }[] }`
- `AutopsyResponse`: `{ archetype: 'SNIPER_SHARK' | 'MOMENTUM_ORCA' | 'EXIT_LIQUIDITY_BAIT' | 'DEEP_WATER_WHALE', headline, verdict, keyFindings: string[], reasoning?: string, krillShield: { maxLatencySec: number, minPoolLiquidityUsd: number, maxClipUsd: number, maxSlippageBps: number, skipThinPools: boolean, rationale: string }, modelUsed: string }`

## 6. Engineering Rules
1. **No fake/mocked market numbers.** Always fetch live data from CoinGecko/Jupiter; if an upstream call fails or a wallet has 0 trades, return a clear error/empty state.
2. **Respect rate limits.** Cache `discover` (2 min), pool metadata (2 min), and OHLCV (5 min) in-memory (`Map` with TTL). Batch pools with `/pools/multi/{addresses}`.
3. **Attribution:** Render `"Market & onchain data powered by CoinGecko API"` with a link to `https://www.coingecko.com/en/api` in the footer and data panels.
4. **Commands:** `pnpm dev` (local), `pnpm build` (verify zero TS/Next errors after changes).
5. **Security:** Never log or commit API keys. `.env.local` is gitignored.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
