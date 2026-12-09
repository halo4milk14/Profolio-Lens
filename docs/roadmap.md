# Portfolio Lens — Feature Roadmap

> Living document. Ranked by impact ÷ feasibility for a solo builder.
> Update checkboxes against commits; re-rank as things change.
> Last reviewed: 2026-12-09

## North Star

Every portfolio tracker shows numbers; almost none answer:
**"Are you actually behaving like the investor you claim to be?"**
The roadmap below is ordered to get to that answer fastest.

---

## Tier 1 — build first

### 1. Investor Profile onboarding
- [ ] Questionnaire → investor type + strategy card: time horizon, risk tolerance,
      target allocation, max drawdown tolerance, stated rules ("buy dips,"
      "never sell at a loss," "max 10% per alt")
- [ ] Strategy card is a first-class object (extends the existing Main/Beta profile system)
- **Why first:** everything else keys off the declared strategy.

### 2. Decision journal at trade time
- [ ] On import/detection of a new buy/sell, prompt: thesis, exit plan, TP/SL, timeframe
- [ ] Store intent with the trade (CBT-style thought record structure)
- **Why:** without intent capture the Guru can only grade outcomes;
  with it, it can grade *decisions*.

### 3. Investment Guru — alignment analysis (the differentiator)
- [ ] Per closed trade: what happened next (would TP/SL have hit? did it recover?)
- [ ] TA snapshot at decision time: RSI-14, MACD, 50/200-MA position, volume z-score,
      distance from 30d high/low
- [ ] Cross-reference with profile + journal intent → plain-English coaching feedback
- [ ] Overall strategy-alignment score, trending over time
- [ ] Behavioral flags: FOMO buys, panic sells, revenge trades, overtrading

**Guru implementation path (no server needed at first):**
- [ ] **Phase 1 — Review digest:** compile structured digest (trades + outcomes +
      TA snapshot + profile) → copy to clipboard → paste to an AI chat
- [ ] **Phase 2 — Local LLM** (Ollama) or tiny serverless proxy; one click in-app.
      Keeps the privacy story: financial data never leaves the machine.
- [ ] **Phase 3 — Full integration:** scheduled quarterly alignment reviews, goals tracking

### 4. Equity curve vs benchmark + timeframes
- [ ] Equity curve vs BTC/ETH benchmark (benchmark engine already exists)
- [ ] Timeframe toggles 1W/1M/3M/1Y/ALL, all normalized to %
- [ ] Underwater plot (% below peak over time)
- [ ] Rolling 30d Sharpe / volatility

---

## Tier 2

### 5. "Mechanical you" backtest
- [ ] Simulate stated strategy applied mechanically to the same period (DCA / target
      allocation + rebalancing)
- [ ] Gap between mechanical-you and actual-you = behavior cost

### 6. Rebalancing planner
- [ ] Strategy targets + drift alerts
- [ ] Tax-aware suggestions (tax engine exists)

### 7. Trade analytics charts
- [ ] Trade P&L histogram → win rate, avg win vs avg loss, expectancy
- [ ] Holding period vs return scatter (is time in market your edge?)
- [ ] Allocation over time (stacked area)
- [ ] Your trades marked on the price chart (buy/sell flags on candles)
- [ ] TA overlays: RSI, MACD, MA(50/200), volume — computed at trade dates for the Guru

---

## Tier 3

- [ ] Exchange API sync (auto-import vs CSV-only) — big UX win, external complexity
- [ ] PWA / mobile pass (localStorage already local; make installable + phone-usable)
- [ ] Specific-lot tax optimization UI (HIFO / specific ID picking on sells)
- [ ] ~~Social/sharing/leaderboards~~ — skip (privacy complexity, low payoff)

---

## Data notes
- Trade dates: Crypto.com CSV exports (already parsed).
- Historical prices for TA: free candle endpoints (CoinGecko / exchange public
  data). Rate-limited but fine for a personal app. Cache aggressively.

## Decisions log
- 2026-12-09 — Roadmap created; Tier 1 order locked: profile → journal → Guru Phase 1 → benchmark charts.
