import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Upload, LayoutDashboard, Coins, List, BarChart3, Eye, 
  TrendingUp, Sparkles, Menu, X, ChevronRight,
  AlertTriangle, Activity, Scale, GitGraph, Receipt, BookOpen,
  Download, RotateCw, Sprout, Compass
} from 'lucide-react';
import type { View, Transaction, Holding, PortfolioStats, ColumnMapping } from './types';
import { parseCSV, parseRawCryptoComCSV, isRawCryptoComCSV, detectColumns } from './utils/csvParser';
import { calculatePortfolio } from './utils/portfolioCalculator';
import { refreshPrices } from './utils/priceService';
import { generateInsights } from './utils/insights';
import { calculateAdvancedMetrics } from './utils/advancedMetrics';
import { calculateBenchmarks } from './utils/benchmarkEngine';
import { calculateCorrelationMatrix, findConcentrationRisk } from './utils/correlationMatrix';
import { generateTaxEvents, generateIncomeEvents, findTaxLossHarvestOpportunities } from './utils/taxEngine';
import { calculateStaking } from './utils/stakingEngine';
import type { JournalEntry } from './types/index';

// Components
import CSVImport from './components/CSVImport';
import Dashboard from './components/Dashboard';
import InvestorProfilePanel from './components/InvestorProfilePanel';
import HoldingsTable from './components/HoldingsTable';
import TransactionsTable from './components/TransactionsTable';
import ChartsView from './components/ChartsView';
import Lenses from './components/Lenses';
import Projections from './components/Projections';
import InsightsPanel from './components/InsightsPanel';
import AdvancedMetricsPanel from './components/AdvancedMetricsPanel';
import BenchmarkPanel from './components/BenchmarkPanel';
import CorrelationMatrix from './components/CorrelationMatrix';
import TaxDashboard from './components/TaxDashboard';
import TradeJournal from './components/TradeJournal';
import ExportPanel from './components/ExportPanel';
import StakingDashboard from './components/StakingDashboard';

const NAV_ITEMS: { view: View; label: string; icon: React.ElementType }[] = [
  { view: 'import', label: 'Import Data', icon: Upload },
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'profile', label: 'Investor Profile', icon: Compass },
  { view: 'holdings', label: 'Holdings', icon: Coins },
  { view: 'transactions', label: 'Transactions', icon: List },
  { view: 'charts', label: 'Charts', icon: BarChart3 },
  { view: 'lenses', label: 'Portfolio Lenses', icon: Eye },
  { view: 'projections', label: 'Projections', icon: TrendingUp },
  { view: 'insights', label: 'Portfolio Insights', icon: Sparkles },
  { view: 'metrics', label: 'Advanced Metrics', icon: Activity },
  { view: 'benchmarks', label: 'Benchmarks', icon: Scale },
  { view: 'correlation', label: 'Correlation', icon: GitGraph },
  { view: 'tax', label: 'Tax Dashboard', icon: Receipt },
  { view: 'journal', label: 'Trade Journal', icon: BookOpen },
  { view: 'staking', label: 'Staking & Yield', icon: Sprout },
  { view: 'export', label: 'Export', icon: Download },
];

// ─── Profile System ───
// Each profile keeps its own dataset in localStorage. The 'default' profile
// uses the legacy storage key; additional profiles are namespaced. A profile
// with `seedAsset` loads a bundled CSV through the app's normal parser the
// first time it's activated.
interface Profile {
  id: string;
  label: string;
  badge?: string;
  seedAsset?: string; // repo-relative path under public/
}

const PROFILES: Profile[] = [
  { id: 'default', label: 'Main' },
  { id: 'beta', label: 'Beta', badge: 'test', seedAsset: 'profiles/beta-transactions.csv' },
];

const CURRENT_PROFILE_KEY = 'portfolio-lens-current-profile';

const profileStorageKey = (profileId: string): string =>
  profileId === 'default' ? 'portfolio-lens-data' : `portfolio-lens-data:${profileId}`;

function App() {
  const [currentView, setCurrentView] = useState<View>('import');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [stats, setStats] = useState<PortfolioStats | null>(null);
  const [currentPrices, setCurrentPrices] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [priceFlash, setPriceFlash] = useState<'up' | 'down' | null>(null);
  const [journal, setJournal] = useState<Record<string, JournalEntry>>({});
  const [currentProfileId, setCurrentProfileId] = useState<string>(() => {
    const saved = localStorage.getItem(CURRENT_PROFILE_KEY);
    return saved && PROFILES.some(p => p.id === saved) ? saved : 'default';
  });

  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Tracks which profile the in-memory transactions belong to. Prevents the
  // autosave effect from writing one profile's data into another's storage
  // while a profile switch is in flight.
  const loadedProfileRef = useRef<string | null>(null);

  // Load a profile's saved data from localStorage; returns null if none.
  const readSavedProfile = (profileId: string) => {
    const saved = localStorage.getItem(profileStorageKey(profileId));
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      return {
        transactions: parsed.transactions.map((t: any) => ({
          ...t,
          date: new Date(t.date),
          firstBuyDate: t.firstBuyDate ? new Date(t.firstBuyDate) : null,
          lastTransactionDate: t.lastTransactionDate ? new Date(t.lastTransactionDate) : null,
        })),
        currentPrices: parsed.currentPrices || {},
        journal: parsed.journal || {},
      };
    } catch (e) {
      console.error('Failed to load saved data:', e);
      return null;
    }
  };

  // Load (or seed) the active profile whenever it changes.
  useEffect(() => {
    let cancelled = false;
    const profile = PROFILES.find(p => p.id === currentProfileId);
    const storageKey = profileStorageKey(currentProfileId);

    const applyData = (data: { transactions: Transaction[]; currentPrices: Record<string, number>; journal: Record<string, JournalEntry> }) => {
      setTransactions(data.transactions);
      setCurrentPrices(data.currentPrices);
      setJournal(data.journal);
      loadedProfileRef.current = currentProfileId;
    };

    const load = async () => {
      const saved = readSavedProfile(currentProfileId);
      if (saved) {
        applyData(saved);
        return;
      }

      // No saved data yet — seed from the bundled CSV if this profile has one
      if (profile?.seedAsset) {
        try {
          setIsLoading(true);
          const res = await fetch(`${import.meta.env.BASE_URL}${profile.seedAsset}`);
          if (!res.ok) throw new Error(`Could not load seed data (HTTP ${res.status})`);
          const csvText = await res.text();
          const firstLine = csvText.split('\n')[0];
          const headers = firstLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''));
          const mapping = detectColumns(headers);
          const { transactions: txs, errors } = parseCSV(csvText, mapping);
          if (errors.length > 0) console.warn('Seed parse warnings:', errors);
          if (cancelled) return;

          const tickers = [...new Set(txs.map(t => t.ticker))];
          const prices = await refreshPrices(tickers, false);
          if (cancelled) return;

          const data = { transactions: txs, currentPrices: prices, journal: {} };
          applyData(data);
          localStorage.setItem(storageKey, JSON.stringify(data));
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to load profile data');
          }
        } finally {
          if (!cancelled) setIsLoading(false);
        }
        return;
      }

      // No saved data, no seed — start empty
      setTransactions([]);
      setCurrentPrices({});
      setJournal({});
      loadedProfileRef.current = currentProfileId;
    };

    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProfileId]);

  // Save to localStorage when data changes (under the active profile's key).
  // Skips writes while a profile switch is still loading its data.
  useEffect(() => {
    if (transactions.length > 0 && loadedProfileRef.current === currentProfileId) {
      localStorage.setItem(profileStorageKey(currentProfileId), JSON.stringify({
        transactions,
        currentPrices,
        journal,
      }));
      localStorage.setItem(CURRENT_PROFILE_KEY, currentProfileId);
    }
  }, [transactions, currentPrices, journal, currentProfileId]);

  // Recalculate portfolio when transactions or prices change
  useEffect(() => {
    if (transactions.length > 0) {
      const { holdings: h, stats: s } = calculatePortfolio(transactions, currentPrices);
      setHoldings(h);
      setStats(s);
    } else {
      setHoldings([]);
      setStats(null);
    }
  }, [transactions, currentPrices]);

  // Auto-refresh prices every 60 seconds
  const handleRefreshPrices = useCallback(async () => {
    if (holdings.length === 0) return;
    setIsLoading(true);
    
    const tickers = holdings.map(h => h.ticker);
    const prices = await refreshPrices(tickers, false);
    
    // Detect overall portfolio value change for flash effect
    if (stats) {
      let newValue = 0;
      for (const h of holdings) {
        newValue += h.quantity * (prices[h.ticker] || h.currentPrice);
      }
      if (newValue > stats.totalValue) setPriceFlash('up');
      else if (newValue < stats.totalValue) setPriceFlash('down');
      
      setTimeout(() => setPriceFlash(null), 2000);
    }
    
    setCurrentPrices(prices);
    setLastRefresh(new Date());
    setIsLoading(false);
  }, [holdings, stats]);

  useEffect(() => {
    if (holdings.length > 0) {
      autoRefreshRef.current = setInterval(() => {
        handleRefreshPrices();
      }, 60000);
    }
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  }, [holdings, handleRefreshPrices]);

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      const isMobileView = window.innerWidth < 1024;
      setIsMobile(isMobileView);
      if (isMobileView) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleCSVUpload = useCallback(async (csvText: string, mapping: ColumnMapping) => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Detect if this is a raw Crypto.com CSV
      const firstLine = csvText.split('\n')[0];
      const headers = firstLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      const isRawCryptoCom = isRawCryptoComCSV(headers);
      
      let txs: Transaction[];
      let errors: string[];
      
      if (isRawCryptoCom) {
        const result = parseRawCryptoComCSV(csvText);
        txs = result.transactions;
        errors = result.errors;
      } else {
        const result = parseCSV(csvText, mapping);
        txs = result.transactions;
        errors = result.errors;
      }
      
      if (errors.length > 0) {
        console.warn('Parse errors:', errors);
      }
      
      setTransactions(txs);
      
      // Fetch current prices
      const tickers = [...new Set(txs.map(t => t.ticker))];
      const prices = await refreshPrices(tickers, false);
      setCurrentPrices(prices);
      
      setCurrentView('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse CSV');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleUpdateTransaction = useCallback((id: string, updates: Partial<Transaction>) => {
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  const handleDeleteTransaction = useCallback((id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  }, []);

  const handleAddTransaction = useCallback((tx: Transaction) => {
    setTransactions(prev => [...prev, tx].sort((a, b) => a.date.getTime() - b.date.getTime()));
  }, []);

  const handleUpdateJournal = useCallback((txId: string, entry: JournalEntry) => {
    setJournal(prev => ({ ...prev, [txId]: entry }));
  }, []);

  // Computed data for new views
  const { timeSeries } = transactions.length > 0
    ? calculatePortfolio(transactions, currentPrices)
    : { timeSeries: [] };

  const advancedMetrics = timeSeries.length > 1
    ? calculateAdvancedMetrics(timeSeries)
    : null;

  const benchmarks = transactions.length > 0
    ? calculateBenchmarks(transactions, timeSeries, currentPrices)
    : [];

  const { tickers: corrTickers, matrix: corrMatrix } = transactions.length > 0
    ? calculateCorrelationMatrix(transactions, currentPrices)
    : { tickers: [], matrix: [] };

  const concentrationRisks = corrMatrix.length > 0
    ? findConcentrationRisk(corrMatrix)
    : [];

  const taxEvents = transactions.length > 0
    ? generateTaxEvents(transactions)
    : [];

  const incomeEvents = transactions.length > 0
    ? generateIncomeEvents(transactions)
    : [];

  const lossOpportunities = holdings.length > 0
    ? findTaxLossHarvestOpportunities(holdings, transactions)
    : [];

  const stakingSummary = transactions.length > 0
    ? calculateStaking(transactions, currentPrices)
    : { totalStakedValue: 0, totalRewardValue: 0, totalEstimatedAnnualIncome: 0, overallApy: 0, positions: [] };

  const insights = stats ? generateInsights(holdings, stats, transactions) : [];

  return (
    <div className="flex h-screen bg-lens-bg overflow-hidden">
      {/* Mobile overlay backdrop */}
      {isMobile && sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`${sidebarOpen ? (isMobile ? 'translate-x-0' : 'w-64') : (isMobile ? '-translate-x-full' : 'w-20')} 
          ${isMobile ? 'fixed inset-y-0 left-0 z-30 w-64' : 'transition-all duration-300 flex-shrink-0'}
          bg-lens-card/95 backdrop-blur-xl border-r border-lens-border flex flex-col`}
      >
        {/* Logo */}
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-purple-600 
            flex items-center justify-center flex-shrink-0">
            <Eye className="w-6 h-6 text-white" />
          </div>
          {sidebarOpen && (
            <div>
              <h1 className="font-bold text-lg text-white">Portfolio Lens</h1>
              <p className="text-xs text-lens-muted">Crypto Intelligence</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = currentView === item.view;
            const disabled = item.view !== 'import' && transactions.length === 0;
            
            return (
              <button
                key={item.view}
                onClick={() => !disabled && setCurrentView(item.view)}
                disabled={disabled}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200
                  ${isActive 
                    ? 'bg-lens-accent/10 text-lens-accent border border-lens-accent/20' 
                    : 'text-lens-text-secondary hover:bg-lens-border/50 hover:text-lens-text'}
                  ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
                `}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && (
                  <span className="font-medium text-sm">{item.label}</span>
                )}
                {isActive && sidebarOpen && (
                  <ChevronRight className="w-4 h-4 ml-auto" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Toggle sidebar */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-4 border-t border-lens-border text-lens-muted hover:text-lens-text transition-colors"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {/* Header */}
        <header className="h-16 border-b border-lens-border flex items-center justify-between px-6 bg-lens-card/30 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            {/* Mobile hamburger */}
            {isMobile && (
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-lg hover:bg-lens-border/50 text-lens-text"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <h2 className="text-lg font-semibold text-white">
              {NAV_ITEMS.find(n => n.view === currentView)?.label}
            </h2>
            <div className="flex items-center gap-0.5 bg-lens-card border border-lens-border rounded-lg p-0.5" title="Switch profile">
              {PROFILES.map(p => {
                const isActive = p.id === currentProfileId;
                return (
                  <button
                    key={p.id}
                    onClick={() => setCurrentProfileId(p.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200 flex items-center gap-1
                      ${isActive
                        ? 'bg-lens-accent/15 text-lens-accent'
                        : 'text-lens-muted hover:text-lens-text hover:bg-lens-border/50'}`}
                  >
                    {p.label}
                    {p.badge && (
                      <span className={`text-[9px] px-1 rounded uppercase tracking-wide ${
                        isActive ? 'bg-lens-accent/25 text-lens-accent' : 'bg-lens-border/60 text-lens-muted'
                      }`}>
                        {p.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {stats && (
              <span className="text-sm text-lens-muted hidden sm:inline">
                {stats.assetCount} assets · {stats.transactionCount} transactions
              </span>
            )}
          </div>
          
          {stats && (
            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-xs text-lens-muted">Portfolio Value</p>
                <p className={`text-lg font-bold transition-colors duration-500 ${
                  priceFlash === 'up' ? 'text-lens-success' : priceFlash === 'down' ? 'text-lens-danger' : 'text-white'
                }`}>
                  ${stats.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className={`text-right hidden sm:block ${stats.totalReturnPercent >= 0 ? 'text-lens-success' : 'text-lens-danger'}`}>
                <p className="text-xs opacity-70">All-Time Return</p>
                <p className="text-lg font-bold">
                  {stats.totalReturnPercent >= 0 ? '+' : ''}{stats.totalReturnPercent.toFixed(2)}%
                </p>
              </div>
              <button
                onClick={handleRefreshPrices}
                disabled={isLoading}
                className="btn-secondary text-sm py-2 px-4 flex items-center gap-2"
                title={lastRefresh ? `Last refreshed: ${lastRefresh.toLocaleTimeString()}` : 'Click to refresh prices'}
              >
                <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          )}
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {error && (
            <div className="mb-6 p-4 bg-lens-danger/10 border border-lens-danger/30 rounded-lg flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-lens-danger flex-shrink-0" />
              <p className="text-lens-danger">{error}</p>
              <button onClick={() => setError(null)} className="ml-auto text-lens-muted hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {currentView === 'import' && (
            <CSVImport 
              onUpload={handleCSVUpload} 
              isLoading={isLoading}
              hasData={transactions.length > 0}
            />
          )}
          
          {currentView === 'dashboard' && stats && (
            <Dashboard stats={stats} holdings={holdings} transactions={transactions} onAddTransaction={handleAddTransaction} />
          )}

          {currentView === 'profile' && (
            <InvestorProfilePanel />
          )}
          
          {currentView === 'holdings' && (
            <HoldingsTable holdings={holdings} onRefresh={handleRefreshPrices} />
          )}
          
          {currentView === 'transactions' && (
            <TransactionsTable 
              transactions={transactions} 
              onUpdate={handleUpdateTransaction}
              onDelete={handleDeleteTransaction}
              onAdd={handleAddTransaction}
            />
          )}
          
          {currentView === 'charts' && stats && (
            <ChartsView 
              holdings={holdings} 
              stats={stats} 
              transactions={transactions}
              currentPrices={currentPrices}
              timeSeries={timeSeries}
            />
          )}
          
          {currentView === 'lenses' && stats && (
            <Lenses 
              holdings={holdings} 
              stats={stats} 
              transactions={transactions}
            />
          )}
          
          {currentView === 'projections' && stats && (
            <Projections 
              holdings={holdings} 
              stats={stats}
              currentPrices={currentPrices}
            />
          )}
          
          {currentView === 'insights' && stats && (
            <InsightsPanel insights={insights} />
          )}

          {currentView === 'metrics' && advancedMetrics && (
            <AdvancedMetricsPanel metrics={advancedMetrics} />
          )}

          {currentView === 'benchmarks' && stats && (
            <BenchmarkPanel benchmarks={benchmarks} portfolioValue={stats.totalValue} />
          )}

          {currentView === 'correlation' && (
            <CorrelationMatrix 
              tickers={corrTickers} 
              matrix={corrMatrix} 
              risks={concentrationRisks} 
            />
          )}

          {currentView === 'tax' && (
            <TaxDashboard
              transactions={transactions}
              holdings={holdings}
              stats={stats!}
              taxEvents={taxEvents}
              incomeEvents={incomeEvents}
              lossOpportunities={lossOpportunities}
            />
          )}

          {currentView === 'journal' && (
            <TradeJournal
              transactions={transactions}
              journal={journal}
              onUpdateJournal={handleUpdateJournal}
            />
          )}

          {currentView === 'staking' && (
            <StakingDashboard
              summary={stakingSummary}
              currentPrices={currentPrices}
            />
          )}

          {currentView === 'export' && stats && (
            <ExportPanel
              transactions={transactions}
              holdings={holdings}
              stats={stats}
              taxEvents={taxEvents}
              incomeEvents={incomeEvents}
            />
          )}
        </div>

        {/* Disclaimer Footer */}
        <footer className="px-6 py-3 border-t border-lens-border bg-lens-card/30 text-xs text-lens-muted text-center">
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          This dashboard is for informational and educational purposes only and does not provide financial, tax, or investment advice.
          Data is stored locally in your browser. Never share your private keys or seed phrases.
          {lastRefresh && (
            <span className="ml-2">· Prices refreshed {lastRefresh.toLocaleTimeString()}</span>
          )}
        </footer>
      </main>
    </div>
  );
}

export default App;
