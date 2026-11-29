# Demo Script (2–3 minutes)

The core journey: **teach → approve on-chain → backtest → paper trade → evaluate → stop**.

## Before you record (about 10 minutes)

- [ ] Phantom is on **devnet** (Settings → Developer settings → Testnet mode → Solana Devnet) with **at least 0.05 devnet SOL**. Use [faucet.solana.com](https://faucet.solana.com) if needed.
- [ ] Open the deployed app, or `npm run dev` at `http://localhost:3000`. Sign in once so Phantom has already approved the site.
- [ ] **Warm up the candle cache** so nothing loads slowly on camera. Open Markets, click **JUP**, and switch between 1h, 4h and 1d. Run one throwaway 90-day JUP backtest on any agent.
- [ ] **Check the AI is working.** One message in any Studio should get a reply in a few seconds. If Gemini is overloaded, wait a minute and try again. The app also falls back to a second model automatically.
- [ ] Browser zoom at 90–100%, a desktop window at 1440 px or wider, and notifications off.
- [ ] Optional: keep a second agent that's already **Eligible**, as a backup for scene 7.

The demo strategy (JUP dip buyer) passed every criterion on the last 90 days of JUP when this was written. Its parameters were picked from past data, and markets move, so before recording run the 90-day backtest once and make sure the evaluation still passes. If it doesn't, try a 1-year backtest, or show the "remaining requirements" view instead. That's honest and still a good demo.

---

## Scene 1: Hook (0:00–0:15)

**Show:** the landing page.

**Say:**
> "Most trading bots are black boxes: you write code or trust someone else's. Solo Trade lets anyone teach a personal AI trader in plain English, prove it with virtual money on real market data, and lock its rules on Solana."

**Do:** click **Connect Wallet**, choose Phantom, then approve the **sign-in message**.

> "Sign-in is a free message signature. No transaction, no funds moved."

## Scene 2: Create an agent on-chain (0:15–0:40)

**Do:** go to **Create agent**.
1. Name it "JUP Dip Buyer" and pick an avatar.
2. Select **JUP** as the token and choose **Aggressive** (10% per trade, 10% daily loss, 3 positions).
3. On Review, click **Register agent** and approve in Phantom.

**Say:**
> "The agent's owner, its risk limits and its allowed tokens are written to my own account on our Solana program. These limits are the hard ceiling. Nothing the AI says can exceed them."

**Show:** the agent page. Point at the **On-chain record**: the PDA, owner and limits with Explorer links.

## Scene 3: Teach it in the Training Studio (0:40–1:15) ⭐

**Do:** click **Training Studio**, then type:

> *Never risk more than 2% per trade. Buy JUP when it drops 5% in a day and RSI is under 35. Take profit at 10%, stop loss at 5%.*

**Say, while the reply types out:**
> "The agent explains what it understood and proposes each rule as a card: entry rules in green, exits in blue, risk in yellow. I stay in control. I can accept, edit or reject each one."

**Do:** click **Accept all**. The rules animate into the live strategy on the right.

**Then type:** *"Actually, risk 30% per trade."*

**Say:**
> "If I ask for more than my on-chain limit, the app caps it in code and tells me why. The AI can't override the chain."

**Do:** reject that change, or accept the capped 10%. Then click **Approve & Save Version 1** and approve in Phantom.

**Say:**
> "Approving hashes the exact strategy with SHA-256 and writes the fingerprint on-chain."

**Show:** the **"Strategy matches on-chain fingerprint"** badge and the Explorer link.

## Scene 4: Backtest on real data (1:15–1:45)

**Do:** go back to the agent and click **Backtest**. Choose JUP, **90d**, then **Run backtest**.

**Say:**
> "This runs on real JUP candles, bar by bar, with no look-ahead, and with fees and slippage on every fill."

**Show:**
- the metrics: return, win rate, max drawdown, profit factor
- the **equity curve against buy-and-hold**
- the candle chart with buy and sell markers

**Then scroll to the trade log:**
> "And every trade explains itself: 'price −5.6% in 1 day and RSI(14)=31 < 35', then 'take profit hit, +10%'."

*(Optional: use **Compare with version…** if you made a v2.)*

## Scene 5: Paper trade with fast replay (1:45–2:10)

**Do:** click **Paper Trade**, then **Fast replay → Replay last 7 days** at **4×**.

**Say:**
> "Paper trading uses $10,000 of virtual funds. Fast replay runs the last seven days of real prices in seconds. You can watch every decision the agent makes, including trades its risk rules blocked."

**Show:** the animated candles and markers, the **Agent decisions** feed, the balance ticking, and the **Virtual funds** badge. At the end, point at **"Saved · verified by the server."**

## Scene 6: Evaluation → Eligible on-chain (2:10–2:35)

**Do:** click **Evaluation**.

**Say:**
> "Before an agent is marked eligible, it has to pass every criterion, and profit isn't the only one: a 90-day backtest, at least 10 trades, drawdown under 20%, profit factor above 1.1, zero risk-limit violations, and a strategy that matches its on-chain fingerprint."

**Show:** all the ✅ criteria, the AI-written summary and the risk score.

**Do:** click **Submit evaluation on-chain** and approve.

> "The program re-checks the thresholds itself and marks the agent **Eligible**. In this version, Eligible doesn't unlock real money. That's the roadmap."

## Scene 7: Owner stays in control (2:35–2:50)

**Do:** on the agent page, click **Verify**. Every check is green, including the strategy fingerprint. Then click **Emergency stop** and confirm in Phantom.

**Say:**
> "And I can stop my agent instantly, on-chain. Stopped is final until I approve a new strategy."

## Scene 8: Close (2:50–3:00)

**Show:** the dashboard, with its virtual balance, agents and on-chain activity.

**Say:**
> "Solo Trade: teach an AI trader in plain English, prove it with virtual money, lock its rules on Solana. Next up: real trades through Jupiter with user approval, session keys, and voice training in Amharic."

---

## If something goes wrong on camera

| Problem | What to do |
|---|---|
| The AI is slow or busy | Wait a moment and resend; the app retries and falls back to a second model. Or use **Add rule** to build the same rules by hand. That's a feature worth showing too. |
| A wallet transaction fails | Make sure Phantom is on devnet and has SOL. Retry. The wizard keeps the same agent ID, so a retry is safe. |
| A backtest is slow the first time | That's the first fetch of the candles. Warm the cache before recording (see the checklist). |
| The evaluation doesn't pass | Show the "remaining requirements" list (an honest result), or switch to a backup agent that's already Eligible. |
