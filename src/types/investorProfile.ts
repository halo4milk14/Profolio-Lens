// ─── Investor Profile (Roadmap Tier 1, item 1) ───
// Captures who the investor SAYS they are: goals, risk tolerance, behavior,
// and a declared strategy with stated rules. This is the baseline the
// alignment analysis ("Investment Guru") grades decisions against, and the
// source of rebalancing targets later.

export type ExperienceLevel = 'new' | 'some' | 'seasoned';
export type TimeCommitment = 'low' | 'medium' | 'high';
export type PrimaryGoal = 'growth' | 'income' | 'preserve' | 'learn';
export type TimeHorizon = 'short' | 'medium' | 'long';
export type RiskTolerance = 'conservative' | 'moderate' | 'aggressive';
export type DrawdownTolerance = 10 | 25 | 50 | 75;
export type DropReaction = 'sell' | 'hold' | 'buy';
export type PastBehavior =
  | 'fomo'
  | 'panic'
  | 'revenge'
  | 'overtrade'
  | 'held_loser'
  | 'leverage'
  | 'none';
export type IntendedStrategy = 'accumulator' | 'swing' | 'momentum' | 'income' | 'balanced';
export type Archetype =
  | 'accumulator'
  | 'swing_strategist'
  | 'momentum_rider'
  | 'yield_farmer'
  | 'pragmatist';

export interface InvestorProfile {
  version: 1;
  createdAt: string; // ISO timestamp
  updatedAt: string;
  experience: ExperienceLevel;
  timeCommitment: TimeCommitment;
  primaryGoal: PrimaryGoal;
  timeHorizon: TimeHorizon;
  riskTolerance: RiskTolerance;
  maxDrawdown: DrawdownTolerance;
  dropReaction: DropReaction;
  pastBehaviors: PastBehavior[];
  intendedStrategy: IntendedStrategy;
  statedRules: string[];
  archetype: Archetype;
}

export const INVESTOR_PROFILE_KEY = 'portfolio-lens-investor-profile';

// ─── Option labels (kept here so the UI stays thin) ───

export const EXPERIENCE_OPTIONS: { value: ExperienceLevel; label: string; hint: string }[] = [
  { value: 'new', label: 'New investor', hint: 'Less than a year in the markets' },
  { value: 'some', label: 'Some experience', hint: '1–3 years, a few cycles' },
  { value: 'seasoned', label: 'Seasoned', hint: '3+ years, survived multiple cycles' },
];

export const TIME_OPTIONS: { value: TimeCommitment; label: string; hint: string }[] = [
  { value: 'low', label: 'Under 1 hour/week', hint: 'Set-and-forget suits me' },
  { value: 'medium', label: '1–5 hours/week', hint: 'I check in regularly' },
  { value: 'high', label: '5+ hours/week', hint: 'Markets are a serious hobby or job' },
];

export const GOAL_OPTIONS: { value: PrimaryGoal; label: string; hint: string }[] = [
  { value: 'growth', label: 'Long-term growth', hint: 'Build wealth over years' },
  { value: 'income', label: 'Generate income', hint: 'Staking, yield, distributions' },
  { value: 'preserve', label: 'Preserve capital', hint: 'Protect what I have first' },
  { value: 'learn', label: 'Learn the markets', hint: 'Skill-building matters most right now' },
];

export const HORIZON_OPTIONS: { value: TimeHorizon; label: string; hint: string }[] = [
  { value: 'short', label: 'Under 1 year', hint: 'I may need this money soon' },
  { value: 'medium', label: '1–5 years', hint: 'Medium-term goals' },
  { value: 'long', label: '5+ years', hint: 'Long game; cycles don’t scare me' },
];

export const RISK_OPTIONS: { value: RiskTolerance; label: string; hint: string }[] = [
  { value: 'conservative', label: 'Conservative', hint: 'Slow and steady; sleep well at night' },
  { value: 'moderate', label: 'Moderate', hint: 'Comfortable with swings for better returns' },
  { value: 'aggressive', label: 'Aggressive', hint: 'High risk, high reward; volatility is opportunity' },
];

export const DRAWDOWN_OPTIONS: { value: DrawdownTolerance; label: string; hint: string }[] = [
  { value: 10, label: '10% dip', hint: 'I’d be uncomfortable quickly' },
  { value: 25, label: '25% correction', hint: 'Normal market noise to me' },
  { value: 50, label: '50% bear market', hint: 'Deep drawdowns are part of the game' },
  { value: 75, label: '75% collapse', hint: 'I’ve seen worse and held' },
];

export const REACTION_OPTIONS: { value: DropReaction; label: string; hint: string }[] = [
  { value: 'sell', label: 'Sell to cut losses', hint: 'Protect what’s left' },
  { value: 'hold', label: 'Hold and do nothing', hint: 'Wait it out' },
  { value: 'buy', label: 'Buy more', hint: 'Discounts don’t last' },
];

export const BEHAVIOR_OPTIONS: { value: PastBehavior; label: string; hint: string }[] = [
  { value: 'fomo', label: 'FOMO bought', hint: 'Bought after a big pump because it kept rising' },
  { value: 'panic', label: 'Panic sold', hint: 'Sold in a dip, then watched it recover' },
  { value: 'revenge', label: 'Revenge traded', hint: 'Immediately traded again after a loss' },
  { value: 'overtrade', label: 'Overtraded', hint: 'Churned positions too often' },
  { value: 'held_loser', label: 'Held a loser too long', hint: 'Refused to cut a bad position' },
  { value: 'leverage', label: 'Used leverage', hint: 'Borrowed or margin — got burned or close' },
  { value: 'none', label: 'None of these', hint: 'Genuinely disciplined so far' },
];

export const STRATEGY_OPTIONS: { value: IntendedStrategy; label: string; hint: string }[] = [
  { value: 'accumulator', label: 'Accumulator', hint: 'Buy and hold; DCA into conviction assets' },
  { value: 'swing', label: 'Swing trader', hint: 'Hold for weeks to months, ride trends' },
  { value: 'momentum', label: 'Momentum trader', hint: 'Days to weeks; move with strength' },
  { value: 'income', label: 'Income / yield', hint: 'Staking and yield first, price second' },
  { value: 'balanced', label: 'Balanced mix', hint: 'A bit of everything, allocation-driven' },
];

export const QUICK_RULES = [
  'I buy dips instead of chasing pumps',
  'I never invest more than I can afford to lose',
  'Max 10% of the portfolio in any single alt',
  'I take profits at predetermined targets',
  'I hold through volatility — no panic selling',
  'I do my own research before any buy',
];

// ─── Archetypes ───

export interface ArchetypeInfo {
  id: Archetype;
  label: string;
  tagline: string;
  description: string;
  suggestedAllocation: { btc: number; eth: number; alts: number; stables: number };
}

export const ARCHETYPES: Record<Archetype, ArchetypeInfo> = {
  accumulator: {
    id: 'accumulator',
    label: 'The Accumulator',
    tagline: 'Time in the market beats timing the market.',
    description:
      'You’re building wealth over years, buying through volatility instead of reacting to it. Your edge is patience and consistency — the Guru will hold you to it when fear or greed show up.',
    suggestedAllocation: { btc: 40, eth: 25, alts: 20, stables: 15 },
  },
  swing_strategist: {
    id: 'swing_strategist',
    label: 'The Swing Strategist',
    tagline: 'Ride the trend, respect the plan.',
    description:
      'You hold for weeks to months and aim to capture big moves. Your edge is discipline at entries and exits — the Guru will check whether your actual holds match your planned holds.',
    suggestedAllocation: { btc: 35, eth: 25, alts: 30, stables: 10 },
  },
  momentum_rider: {
    id: 'momentum_rider',
    label: 'The Momentum Rider',
    tagline: 'Strength begets strength — until it doesn’t.',
    description:
      'You move fast and ride strength, which means your risk control has to be tighter than everyone else’s. The Guru will focus hard on your exits and your worst trades.',
    suggestedAllocation: { btc: 25, eth: 20, alts: 45, stables: 10 },
  },
  yield_farmer: {
    id: 'yield_farmer',
    label: 'The Yield Farmer',
    tagline: 'Make the assets work while you wait.',
    description:
      'Income comes first: staking, yield, compounding. Your edge is time plus yield — the Guru will watch whether chasing yield ever pushes you into risk you didn’t sign up for.',
    suggestedAllocation: { btc: 30, eth: 30, alts: 25, stables: 15 },
  },
  pragmatist: {
    id: 'pragmatist',
    label: 'The Pragmatist',
    tagline: 'A bit of everything, guided by allocation.',
    description:
      'Your answers mix strategies, which is fine — as long as you know which strategy is driving each decision. The Guru will help you tag decisions and spot when one style drifts into another.',
    suggestedAllocation: { btc: 35, eth: 25, alts: 25, stables: 15 },
  },
};

// ─── Derivation ───

export function deriveArchetype(a: {
  intendedStrategy: IntendedStrategy;
  timeHorizon: TimeHorizon;
  dropReaction: DropReaction;
  riskTolerance: RiskTolerance;
  primaryGoal: PrimaryGoal;
  pastBehaviors: PastBehavior[];
}): Archetype {
  // Declared strategy dominates when it's explicit.
  if (a.intendedStrategy === 'income') return 'yield_farmer';
  if (a.intendedStrategy === 'momentum') return 'momentum_rider';
  if (a.intendedStrategy === 'swing') return 'swing_strategist';
  if (a.intendedStrategy === 'accumulator') return 'accumulator';
  // 'balanced' → derive from the strongest signals
  if (
    a.timeHorizon === 'long' &&
    a.dropReaction !== 'sell' &&
    a.riskTolerance !== 'aggressive'
  ) {
    return 'accumulator';
  }
  if (
    a.riskTolerance === 'aggressive' &&
    (a.pastBehaviors.includes('fomo') || a.pastBehaviors.includes('overtrade'))
  ) {
    return 'momentum_rider';
  }
  if (a.primaryGoal === 'income') return 'yield_farmer';
  return 'pragmatist';
}

// Behaviors the Guru should coach (everything except 'none').
export function disciplineFlags(p: InvestorProfile): PastBehavior[] {
  return p.pastBehaviors.filter(b => b !== 'none');
}

export function isValidProfile(raw: unknown): raw is InvestorProfile {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Record<string, unknown>;
  return (
    p.version === 1 &&
    typeof p.experience === 'string' &&
    typeof p.intendedStrategy === 'string' &&
    Array.isArray(p.statedRules) &&
    typeof p.archetype === 'string'
  );
}
