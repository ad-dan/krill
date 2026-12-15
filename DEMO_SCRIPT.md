# Krill 🦐 — 3-Minute Hackathon Demo Script

**Live URL:** `https://krillbill.vercel.app`  
**Judging Lens:** *"Are the numbers right, and is the risk handled?"*

---

### 0:00 – 0:30 · The Hook (Landing Page `/`)
- **Show:** `https://krillbill.vercel.app`
- **Say:**  
  *"Every Solana copy-trading bot shows you a whale’s realized PnL—not what happens to **your** PnL when you enter 15 seconds late into a thin pool. **Krill** is a Copy-Trade Reality Check and Whale Forensics terminal powered by the CoinGecko Onchain API and Jupiter v1. Click **Launch Terminal** (or **Try Demo Wallet**) to jump straight into live Solana data."*

---

### 0:30 – 1:15 · Live Discovery & Deterministic Latency Decay (`/app` → Overview Tab)
- **Action:**
  1. Show the **Live Trending Whales** strip populated directly from CoinGecko’s `/trending_pools` + `/top_traders`.
  2. Click a live whale (or paste an address / click **Audit My Wallet**).
  3. Point to the **Copyability Score (0–100)** and the 4 transparent sub-scores (Latency Decay, Pool Depth, Hold Duration, Consistency).
  4. **Signature Demo Moment:** Drag the **Entry Latency slider (`0s → 30s → 60s`)** and **Clip Size slider (`$100 → $5,000`)** and watch the **Whale vs. Krill** equity curve diverge in real time.
- **Say:**  
  *"100% of these numbers are deterministic—computed from CoinGecko’s wallet trade history, batch pool liquidity reserves, and 1-minute OHLCV candles. Watch what happens when we add just 15 seconds of copy latency and a $1,000 clip: the whale’s edge decays sharply from price drift and pool-depth slippage."*

---

### 1:15 – 2:00 · AI Whale Autopsy & Executable "Krill Shield" (AI Autopsy + Trade Forensics Tabs)
- **Action:**
  1. Open the **AI Autopsy** tab.
  2. Show the ocean archetype badge (e.g., `SNIPER_SHARK`, `MOMENTUM_ORCA`, `EXIT_LIQUIDITY_BAIT`), evidence-cited forensic memo, and generated **Krill Shield** rulebook (`Max Latency`, `Min Pool Liquidity`, `Max Clip`, `Max Slippage`).
  3. Click **Apply Krill Shield**.
  4. Switch to **Trade Forensics** tab to show per-trade Whale Fill vs. Krill Simulated Fill, pool depth, slippage bps, and which risky swaps Krill Shield automatically **Blocked**.
- **Say:**  
  *"AI never invents numbers here—it reads the verified CoinGecko JSON audit to classify the whale and generate an executable **Krill Shield** rulebook. One click snaps our simulator and trade table to those guardrails, blocking thin-pool traps before they drain a follower."*

---

### 2:00 – 2:45 · Solana Wallet Connect & Live Jupiter Execution Guard (Jupiter Guard Tab)
- **Action:**
  1. Open the **Jupiter Guard** tab.
  2. Show the whale’s live Solana token holdings (from CoinGecko `/wallets/{wallet}/balances`).
  3. Select a token + clip size to pull a **live Jupiter Swap API v1 quote** showing real-time route, price impact %, and a clear **PASS / BLOCKED** verdict against the active Krill Shield.
  4. Highlight the connected Solana wallet (Phantom/Solflare or Demo Wallet) with live SOL/USDC balances and the **Execute Guarded Swap** / **Open in Jupiter** action.
- **Say:**  
  *"Before mirroring any open position, Krill checks a live Jupiter v1 quote against our Krill Shield slippage and liquidity limits. If a trade breaches the guardrail, Krill flags it; if it passes, you can build and sign the guarded Jupiter transaction right from your Solana wallet."*

---

### 2:45 – 3:00 · Close
- **Point to:** The persistent **CoinGecko API** attribution footer.
- **Say:**  
  *"That’s **Krill**—live on `krillbill.vercel.app`, 100% powered by CoinGecko Onchain API, Jupiter v1, and Solana. Don’t get eaten by the whales—audit the decay before you copy."*
