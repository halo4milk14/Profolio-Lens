# Portfolio Lens - Crypto Intelligence Dashboard

A personal, self-hosted crypto portfolio tracker built with React, TypeScript, and Tailwind CSS. Designed for serious crypto investors who want full control over their data.

## Features

### CSV Import
- Drag-and-drop CSV upload
- Auto-detection of column mappings for common exchange formats (Crypto.com, Coinbase, Binance, etc.)
- Manual column mapper for custom formats
- Transaction validation and confidence scoring
- Preview before import

### Dashboard
- Total portfolio value, invested amount, and all-time return
- Realized vs unrealized P&L breakdown
- Top holdings with allocation percentages
- Best/worst performers
- Recent transactions
- Key metrics cards

### Holdings Table
- Sortable table with 10+ columns
- Search and filter by asset
- Current price, cost basis, average buy price
- Unrealized/realized/total P&L per asset
- Allocation visualization with progress bars
- Fee tracking per asset

### Transaction History
- Full transaction table with pagination (25/50/100/250 per page)
- Filter by type, confidence, search text
- Sort by any column
- Inline editing
- Delete transactions
- Add manual transactions
- Warning indicators for suspicious data

### Charts & Visualizations
- Portfolio value over time (area chart)
- Asset allocation pie chart
- P&L by asset (bar chart)
- Cost basis vs current value (stacked bar)
- Investment timeline (line chart)
- Fees over time (bar chart)
- Cumulative P&L (area chart)

### Portfolio Lenses
Analyze your portfolio through different analytical perspectives:
- **Performance Lens**: Top gainers and losers
- **Allocation Lens**: Where your money is concentrated
- **Risk Lens**: Concentration metrics, underwater positions
- **Behavior Lens**: Trading frequency, buy/sell ratio, hold times
- **Fee Lens**: Total fees paid, top fee assets
- **Timing Lens**: Monthly buy/sell activity
- **Tax Prep Lens**: Realized gains/losses, income events, short-term vs long-term (not tax advice)

### Projections (What-If Scenarios)
- **Price Targets**: Set target prices per asset and see projected portfolio value
- **Percent Change**: Simulate entire portfolio moving by a percentage
- **DCA Simulator**: Simulate dollar-cost averaging with configurable amount, frequency, and duration
- **Rebalance**: Calculate adjustments needed to reach target allocations

### AI Insights Panel
Automatically generated plain-English insights from your portfolio data:
- Portfolio overview and performance summary
- Best/worst performer identification
- Concentration risk warnings
- Trading fee analysis
- Realized vs unrealized P&L breakdown
- Trading frequency metrics
- Underwater position tracking
- Taxable gains identification
- Fee efficiency analysis
- Buying pattern analysis

## Technology Stack

- **React 19** + **TypeScript**
- **Vite** (build tool)
- **Tailwind CSS** (styling)
- **Recharts** (charts/visualizations)
- **PapaParse** (CSV parsing)
- **date-fns** (date formatting)
- **lucide-react** (icons)
- **CoinGecko API** (live price data - free tier)

## Security & Privacy

- **No server required**: All data stays in your browser (localStorage)
- **No API keys needed**: Uses free CoinGecko API (rate limited)
- **No seed phrases**: Never asks for private keys or recovery phrases
- **Local only**: No data is sent to any external server
- **Disclaimer**: "This dashboard is for informational and educational purposes only and does not provide financial, tax, or investment advice."

## Project Structure

```
portfolio-lens/
├── src/
│   ├── components/
│   │   ├── App.tsx              # Main app shell & navigation
│   │   ├── CSVImport.tsx        # CSV upload & column mapping
│   │   ├── Dashboard.tsx        # Portfolio overview dashboard
│   │   ├── HoldingsTable.tsx    # Sortable holdings table
│   │   ├── TransactionsTable.tsx # Transaction history with editing
│   │   ├── ChartsView.tsx       # Charts & visualizations
│   │   ├── Lenses.tsx           # Portfolio analytical lenses
│   │   ├── Projections.tsx      # What-if scenario simulator
│   │   └── InsightsPanel.tsx    # AI-style insights
│   ├── utils/
│   │   ├── csvParser.ts         # CSV parsing & type normalization
│   │   ├── portfolioCalculator.ts # FIFO cost basis, P&L calculations
│   │   ├── priceService.ts       # Live price fetching (CoinGecko)
│   │   └── insights.ts           # Insight generation engine
│   ├── types.ts                 # TypeScript interfaces & types
│   ├── index.css                # Tailwind CSS + custom theme
│   └── main.tsx                 # Entry point
├── tailwind.config.js           # Custom color palette & theme
├── index.html                   # HTML template
└── package.json
```

## How to Use

1. **Start the dev server:**
   ```bash
   cd portfolio-lens
   npm run dev
   ```

2. **Open in browser:**
   Navigate to `http://localhost:5173`

3. **Import your CSV:**
   - Click "Choose File" and select your Crypto.com transaction export
   - Review auto-detected column mappings
   - Adjust any incorrect mappings
   - Click "Import Transactions"

4. **Explore your data:**
   - **Dashboard**: Overview of portfolio performance
   - **Holdings**: Detailed table of all assets
   - **Transactions**: Full history with editing capabilities
   - **Charts**: Visual analysis of your portfolio
   - **Portfolio Lenses**: Different analytical perspectives
   - **Projections**: What-if scenarios
   - **AI Insights**: Automatically generated observations

5. **Refresh prices:**
   Click "Refresh Prices" in the header to fetch current prices from CoinGecko

## Supported Transaction Types

The app normalizes all transactions into these types:
- `buy` / `sell` - Fiat purchases and sales
- `swap_out` / `swap_in` - Crypto-to-crypto trades
- `deposit` / `withdrawal` - External transfers
- `transfer_in` / `transfer_out` - Wallet transfers
- `staking_reward` / `mining_reward` / `airdrop` - Income events
- `fee` - Trading/network fees
- `ignore` - Net-zero entries (e.g., precredit/repayment pairs)

## Cost Basis Method

Currently uses **FIFO** (First In, First Out) for calculating realized gains/losses. This is the standard method for crypto tax reporting in most jurisdictions.

## Data Persistence

Your transaction data is automatically saved to `localStorage` in your browser. It will persist between sessions. No account or login required.

## Known Limitations

- CoinGecko free API has rate limits (1.2 seconds between requests)
- Historical prices for tax calculations use current prices as fallback
- Token migrations (e.g., MATIC → POL) need manual handling
- Staking lock/unlock events are tracked as transfers, not taxable events
- Stock trades (BBAI, MSTR) are treated as crypto-like assets

## Future Enhancements

- Backend server for persistent storage and multi-device sync
- User accounts and authentication
- Multiple portfolio support
- Export to tax software formats (TurboTax, TaxAct, etc.)
- More chart types (drawdown, heatmap, calendar)
- Historical price lookup for accurate tax calculations
- Custom cost basis methods (LIFO, HIFO, specific identification)
- Mobile app (React Native)
- Dark/light mode toggle

## License

MIT - Built for personal use. Not financial advice.
