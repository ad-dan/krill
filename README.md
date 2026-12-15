# KrillBill

Check any Solana wallet before you copy its trades.

Live app: [krillbill.vercel.app](https://krillbill.vercel.app)

Most copy-trading tools only show how much a big trader made. They leave out what happens when your order lands 5 to 60 seconds later in a small Solana pool, where the price has already moved and slippage eats into your entry.

KrillBill replays a wallet's recent Solana trades at your delay and trade size using live CoinGecko and Jupiter data. You get a 0 to 100 Copy score, a plain-English AI summary of how the wallet trades, and safety limits you can check on Jupiter before buying.

![KrillBill landing page with wallet search and live trending Solana wallets](docs/screenshots/landing.png)

## How it works

You do not need an account or a connected wallet to inspect a trader. Open the app, pick a wallet from the live trending list or paste any Solana address, and go through these three steps.

### 1. Replay the wallet's trades with a delay

KrillBill pulls up to 100 recent Solana DEX swaps for the wallet, matches them with pool liquidity and 1-minute price candles from CoinGecko, and simulates what your fills would have looked like if you entered late.

You can adjust the wait time (from 0 to 60 seconds) and your dollar amount per trade to see how fast profit drops off. Each wallet gets a Copy score from 0 to 100 based on four things: how well profit survives a delay, pool size, typical hold time, and win rate.

![KrillBill Overview showing whale profit vs. delayed follower profit and the Copy score breakdown](docs/screenshots/terminal-overview.png)

### 2. Read the AI breakdown and turn on Krill Shield

The AI Breakdown tab reads the numbers already calculated from CoinGecko and Jupiter and explains how the wallet trades in plain English, such as whether it snipes small pools or holds in deeper markets. All prices and profit figures come from the audit itself.

It also suggests Krill Shield limits for wait time, minimum pool size, trade size, and slippage. Turning on Krill Shield filters risky trades out of your test and applies those same limits on Jupiter. You can also ask follow-up questions about the wallet at the bottom of the page.

![KrillBill AI Breakdown showing the wallet classification, Krill Shield limits, and wallet Q&A](docs/screenshots/terminal-autopsy.png)

### 3. Check a live Jupiter quote before buying

The Jupiter Check tab lists the tokens the whale currently holds. Pick any token (or paste a token address) to pull a live Jupiter Swap v1 quote for your trade size. If the route has high price impact or breaks your Krill Shield limits, the panel blocks it and explains why.

If you connect Phantom or Solflare, you can also check your SOL and USDC balances or audit your own wallet.

![KrillBill Jupiter Check showing whale token holdings and a live quote blocked by Krill Shield](docs/screenshots/terminal-jupiter.png)

## Basic tech used

KrillBill is a full-stack Next.js app. All external API calls run on the server under `src/app/api/` so API keys stay out of the browser.

- Next.js 16 (App Router), React 19, TypeScript, and Tailwind CSS v4 run the web app and API routes, with Recharts for the profit charts.
- CoinGecko Pro API (`src/lib/coingecko.ts`) supplies all market and onchain Solana data: trending pools, top traders, wallet swaps, token balances, batch pool liquidity, token metadata, and 1-minute OHLCV candles. The server caches responses in memory for a few minutes to stay within rate limits.
- Deterministic copy engine (`src/lib/quant/copyEngine.ts`) computes latency drift, pool-depth slippage, whale vs. follower profit, and the 0 to 100 Copy score from CoinGecko data.
- Solana and Jupiter (`src/lib/solana.ts`, `src/lib/jupiter.ts`) connect to Phantom and Solflare via `@solana/wallet-adapter-react`, read balances with `@solana/web3.js`, and fetch live quotes from Jupiter Swap API v1.
- LLM summary (`src/lib/deepseek.ts`) uses the `openai` SDK pointed at OpenRouter or DeepSeek. It reads the computed audit JSON and outputs the trader archetype, summary bullets, and Krill Shield limits, with a fallback parser if a model is rate limited.
- Supabase (`src/lib/reputation.ts`) optionally stores wallet reputation history across audits.

### Main folders

```text
src/
├── app/
│   ├── page.tsx                  # Landing page
│   ├── app/page.tsx              # Wallet audit terminal
│   └── api/                      # Server routes (discover, audit, autopsy, jupiter-guard, jupiter-swap, wallet-balance, reputation)
├── components/                   # UI views, charts, wallet provider, and panels
└── lib/
    ├── coingecko.ts              # Cached CoinGecko Pro API client
    ├── jupiter.ts                # Jupiter Swap API v1 client
    ├── deepseek.ts               # AI summary and Krill Shield client
    ├── solana.ts                 # Solana RPC balance helpers
    ├── reputation.ts             # Optional Supabase reputation storage
    └── quant/copyEngine.ts       # Delay, slippage, and Copy score math
```

## Run it on your own machine

### Prerequisites

- Node.js 20 or newer
- `pnpm` (`npm install -g pnpm` if you do not have it)
- API keys for CoinGecko Pro, Jupiter, and OpenRouter (or DeepSeek)

### 1. Clone the repo and install dependencies

```bash
git clone https://github.com/ad-dan/krill.git
cd krill
pnpm install
```

### 2. Set up your environment variables

Copy the example file to `.env.local`:

```bash
cp .env.example .env.local
```

Open `.env.local` and add your keys (never commit `.env.local` to git):

| Variable | Required | What it does |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Yes | CoinGecko Pro API key for Solana pools, trades, balances, and candles |
| `COINGECKO_BASE_URL` | Yes | Defaults to `https://pro-api.coingecko.com/api/v3` |
| `JUPITER_API_KEY` | Yes | Jupiter API key for live swap quotes and price impact checks |
| `LLM_API_KEY` | Yes | OpenRouter or DeepSeek API key for the AI Breakdown tab |
| `LLM_BASE_URL` | Yes | `https://openrouter.ai/api/v1` (or `https://api.deepseek.com/v1`) |
| `DEEPSEEK_MODEL`, `LLM_MODEL` | Yes | Model name, such as a free OpenRouter model or `deepseek/deepseek-chat` |
| `NEXT_PUBLIC_SOLANA_RPC_URL`, `SOLANA_RPC_URL` | Yes | Solana mainnet RPC URL (defaults to `https://api.mainnet-beta.solana.com`) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Optional | Saves wallet reputation scores and audit history |
| `CRON_SECRET` | Optional | Bearer token for scheduled whale refreshes |
| `NEXT_PUBLIC_SITE_URL` | Optional | Public URL used for OpenGraph and SEO metadata |

### 3. Start the dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, or [http://localhost:3000/app](http://localhost:3000/app) to jump straight into the terminal.

### 4. Build for production

```bash
pnpm build
pnpm start
```

## Data attribution

Market and onchain data powered by [CoinGecko API](https://www.coingecko.com/en/api). Live Solana swap quotes powered by [Jupiter](https://jup.ag).
