import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass, ChevronRight, ChevronLeft, Check, Plus, X, Pencil,
  Target, Shield, Brain, Clock, Flag, Sparkles, AlertTriangle, Lightbulb,
} from 'lucide-react';
import {
  type InvestorProfile, type Archetype, type PastBehavior,
  INVESTOR_PROFILE_KEY, isValidProfile, deriveArchetype, disciplineFlags,
  ARCHETYPES, EXPERIENCE_OPTIONS, TIME_OPTIONS, GOAL_OPTIONS, HORIZON_OPTIONS,
  RISK_OPTIONS, DRAWDOWN_OPTIONS, REACTION_OPTIONS, BEHAVIOR_OPTIONS,
  STRATEGY_OPTIONS, QUICK_RULES,
} from '../types/investorProfile';

// ─── Storage ───

function loadProfile(): InvestorProfile | null {
  try {
    const raw = localStorage.getItem(INVESTOR_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidProfile(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveProfile(p: InvestorProfile) {
  localStorage.setItem(INVESTOR_PROFILE_KEY, JSON.stringify(p));
}

// ─── Wizard draft ───

interface Draft {
  experience: InvestorProfile['experience'] | null;
  timeCommitment: InvestorProfile['timeCommitment'] | null;
  primaryGoal: InvestorProfile['primaryGoal'] | null;
  timeHorizon: InvestorProfile['timeHorizon'] | null;
  riskTolerance: InvestorProfile['riskTolerance'] | null;
  maxDrawdown: InvestorProfile['maxDrawdown'] | null;
  dropReaction: InvestorProfile['dropReaction'] | null;
  pastBehaviors: PastBehavior[];
  intendedStrategy: InvestorProfile['intendedStrategy'] | null;
  statedRules: string[];
}

const EMPTY_DRAFT: Draft = {
  experience: null, timeCommitment: null, primaryGoal: null, timeHorizon: null,
  riskTolerance: null, maxDrawdown: null, dropReaction: null, pastBehaviors: [],
  intendedStrategy: null, statedRules: [],
};

function draftFromProfile(p: InvestorProfile): Draft {
  return {
    experience: p.experience, timeCommitment: p.timeCommitment,
    primaryGoal: p.primaryGoal, timeHorizon: p.timeHorizon,
    riskTolerance: p.riskTolerance, maxDrawdown: p.maxDrawdown,
    dropReaction: p.dropReaction, pastBehaviors: p.pastBehaviors,
    intendedStrategy: p.intendedStrategy, statedRules: p.statedRules,
  };
}

const STEPS = [
  { id: 'experience', label: 'Experience', icon: Clock },
  { id: 'goals', label: 'Goals', icon: Flag },
  { id: 'risk', label: 'Risk', icon: Shield },
  { id: 'behavior', label: 'Behavior', icon: Brain },
  { id: 'strategy', label: 'Strategy', icon: Target },
] as const;

// Steps 0–3 require all of their keys to be set; step 4 (strategy) too, but rules may be empty.
const REQUIRED: (keyof Draft)[][] = [
  ['experience', 'timeCommitment'],
  ['primaryGoal', 'timeHorizon'],
  ['riskTolerance', 'maxDrawdown'],
  ['dropReaction'],
  ['intendedStrategy'],
];

function stepComplete(draft: Draft, step: number): boolean {
  return REQUIRED[step].every(k => draft[k] !== null && (k !== 'pastBehaviors'));
}

// ─── Shared bits ───

function OptionCard({
  selected, onClick, label, hint, multi,
}: {
  selected: boolean; onClick: () => void; label: string; hint: string; multi?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-lg border transition-all duration-200 flex items-start gap-3
        ${selected
          ? 'border-lens-accent bg-lens-accent/10'
          : 'border-lens-border bg-lens-card/40 hover:border-lens-text-secondary/40'}`}
    >
      <div className={`w-5 h-5 ${multi ? 'rounded-md' : 'rounded-full'} border flex-shrink-0 mt-0.5 flex items-center justify-center
        ${selected ? 'border-lens-accent bg-lens-accent' : 'border-lens-text-secondary/40'}`}>
        {selected && <Check className="w-3.5 h-3.5 text-white" />}
      </div>
      <div>
        <p className={`font-medium text-sm ${selected ? 'text-white' : 'text-lens-text'}`}>{label}</p>
        <p className="text-xs text-lens-muted mt-0.5">{hint}</p>
      </div>
    </button>
  );
}

function QuestionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-lens-text mb-3 uppercase tracking-wide">{title}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{children}</div>
    </div>
  );
}

// ─── Main component ───

export default function InvestorProfilePanel() {
  const [profile, setProfile] = useState<InvestorProfile | null>(() => loadProfile());
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [customRule, setCustomRule] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const startEditing = () => {
    setDraft(profile ? draftFromProfile(profile) : EMPTY_DRAFT);
    setStep(0);
    setEditing(true);
  };

  const finish = () => {
    const now = new Date().toISOString();
    const archetype: Archetype = deriveArchetype({
      intendedStrategy: draft.intendedStrategy!,
      timeHorizon: draft.timeHorizon!,
      dropReaction: draft.dropReaction!,
      riskTolerance: draft.riskTolerance!,
      primaryGoal: draft.primaryGoal!,
      pastBehaviors: draft.pastBehaviors,
    });
    const next: InvestorProfile = {
      version: 1,
      createdAt: profile?.createdAt ?? now,
      updatedAt: now,
      experience: draft.experience!,
      timeCommitment: draft.timeCommitment!,
      primaryGoal: draft.primaryGoal!,
      timeHorizon: draft.timeHorizon!,
      riskTolerance: draft.riskTolerance!,
      maxDrawdown: draft.maxDrawdown!,
      dropReaction: draft.dropReaction!,
      pastBehaviors: draft.pastBehaviors,
      intendedStrategy: draft.intendedStrategy!,
      statedRules: draft.statedRules,
      archetype,
    };
    saveProfile(next);
    setProfile(next);
    setEditing(false);
  };

  const canNext = stepComplete(draft, step);
  const isLast = step === STEPS.length - 1;

  if (!profile || editing) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        <div>
          <h3 className="text-xl font-semibold text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-lens-accent" />
            Investor Profile
          </h3>
          <p className="text-sm text-lens-muted mt-1">
            {profile
              ? 'Editing your profile. This is the baseline your Investment Guru will grade your decisions against.'
              : 'Who are you as an investor — honestly? This takes two minutes and becomes the baseline for alignment analysis, coaching, and rebalancing targets.'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2">
          {STEPS.map((s, i) => (
            <React.Fragment key={s.id}>
              {i > 0 && <div className={`flex-1 h-px ${i <= step ? 'bg-lens-accent' : 'bg-lens-border'}`} />}
              <button
                onClick={() => i < step && setStep(i)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all
                  ${i === step
                    ? 'bg-lens-accent text-white'
                    : i < step
                      ? 'bg-lens-accent/15 text-lens-accent'
                      : 'bg-lens-card border border-lens-border text-lens-muted'}`}
              >
                <s.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>

        <div className="glass-card p-6 space-y-8">
          {step === 0 && (
            <>
              <QuestionBlock title="How long have you been investing?">
                {EXPERIENCE_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.experience === o.value}
                    onClick={() => setDraft(d => ({ ...d, experience: o.value }))} />
                ))}
              </QuestionBlock>
              <QuestionBlock title="How much time do you spend on this per week?">
                {TIME_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.timeCommitment === o.value}
                    onClick={() => setDraft(d => ({ ...d, timeCommitment: o.value }))} />
                ))}
              </QuestionBlock>
            </>
          )}

          {step === 1 && (
            <>
              <QuestionBlock title="What’s the primary goal for this portfolio?">
                {GOAL_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.primaryGoal === o.value}
                    onClick={() => setDraft(d => ({ ...d, primaryGoal: o.value }))} />
                ))}
              </QuestionBlock>
              <QuestionBlock title="What’s your time horizon?">
                {HORIZON_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.timeHorizon === o.value}
                    onClick={() => setDraft(d => ({ ...d, timeHorizon: o.value }))} />
                ))}
              </QuestionBlock>
            </>
          )}

          {step === 2 && (
            <>
              <QuestionBlock title="How would you describe your risk tolerance?">
                {RISK_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.riskTolerance === o.value}
                    onClick={() => setDraft(d => ({ ...d, riskTolerance: o.value }))} />
                ))}
              </QuestionBlock>
              <QuestionBlock title="What’s the biggest drop you could stomach without selling?">
                {DRAWDOWN_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.maxDrawdown === o.value}
                    onClick={() => setDraft(d => ({ ...d, maxDrawdown: o.value }))} />
                ))}
              </QuestionBlock>
            </>
          )}

          {step === 3 && (
            <>
              <QuestionBlock title="If your portfolio dropped 30% in a week, what would you actually do?">
                {REACTION_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.dropReaction === o.value}
                    onClick={() => setDraft(d => ({ ...d, dropReaction: o.value }))} />
                ))}
              </QuestionBlock>
              <div>
                <h4 className="text-sm font-semibold text-lens-text mb-3 uppercase tracking-wide">
                  Be honest — which of these have you actually done? (pick all that apply)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BEHAVIOR_OPTIONS.map(o => {
                    const selected = draft.pastBehaviors.includes(o.value);
                    return (
                      <OptionCard key={o.value} label={o.label} hint={o.hint} multi
                        selected={selected}
                        onClick={() => setDraft(d => {
                          const has = d.pastBehaviors.includes(o.value);
                          let next: PastBehavior[];
                          if (o.value === 'none') {
                            next = has ? [] : ['none'];
                          } else {
                            next = has
                              ? d.pastBehaviors.filter(b => b !== o.value)
                              : [...d.pastBehaviors.filter(b => b !== 'none'), o.value];
                          }
                          return { ...d, pastBehaviors: next };
                        })} />
                    );
                  })}
                </div>
                <p className="text-xs text-lens-muted mt-3 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-lens-accent" />
                  Nobody sees this but you. These become the Guru’s coaching focus areas.
                </p>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <QuestionBlock title="Which strategy do you intend to follow?">
                {STRATEGY_OPTIONS.map(o => (
                  <OptionCard key={o.value} label={o.label} hint={o.hint}
                    selected={draft.intendedStrategy === o.value}
                    onClick={() => setDraft(d => ({ ...d, intendedStrategy: o.value }))} />
                ))}
              </QuestionBlock>
              <div>
                <h4 className="text-sm font-semibold text-lens-text mb-3 uppercase tracking-wide">
                  Rules you commit to (pick any, add your own)
                </h4>
                <div className="flex flex-wrap gap-2 mb-4">
                  {QUICK_RULES.map(rule => {
                    const selected = draft.statedRules.includes(rule);
                    return (
                      <button
                        key={rule}
                        onClick={() => setDraft(d => ({
                          ...d,
                          statedRules: selected
                            ? d.statedRules.filter(r => r !== rule)
                            : [...d.statedRules, rule],
                        }))}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                          selected ? 'bg-lens-accent text-white' : 'bg-lens-bg text-lens-muted hover:text-white'
                        }`}
                      >
                        {rule}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    value={customRule}
                    onChange={e => setCustomRule(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && customRule.trim()) {
                        e.preventDefault();
                        const rule = customRule.trim();
                        if (!draft.statedRules.includes(rule)) {
                          setDraft(d => ({ ...d, statedRules: [...d.statedRules, rule] }));
                        }
                        setCustomRule('');
                      }
                    }}
                    placeholder="Add your own rule and press Enter…"
                    className="flex-1 bg-lens-bg border border-lens-border rounded-lg px-4 py-2 text-sm text-white placeholder-lens-muted focus:outline-none focus:border-lens-accent"
                  />
                  <button
                    onClick={() => {
                      const rule = customRule.trim();
                      if (rule && !draft.statedRules.includes(rule)) {
                        setDraft(d => ({ ...d, statedRules: [...d.statedRules, rule] }));
                      }
                      setCustomRule('');
                    }}
                    disabled={!customRule.trim()}
                    className="btn-secondary text-sm px-4 flex items-center gap-1 disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                {draft.statedRules.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {draft.statedRules.map(rule => (
                      <div key={rule} className="flex items-center justify-between bg-lens-bg border border-lens-border rounded-lg px-4 py-2">
                        <span className="text-sm text-lens-text">{rule}</span>
                        <button
                          onClick={() => setDraft(d => ({ ...d, statedRules: d.statedRules.filter(r => r !== rule) }))}
                          className="text-lens-muted hover:text-lens-danger"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Wizard nav */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => (step === 0 ? setEditing(false) : setStep(s => s - 1))}
            className="btn-secondary text-sm px-4 py-2 flex items-center gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            {step === 0 ? (profile ? 'Cancel' : 'Back') : 'Previous'}
          </button>
          {isLast ? (
            <button
              onClick={finish}
              disabled={!canNext}
              className="btn-primary text-sm px-5 py-2 flex items-center gap-2 disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              Save Profile
            </button>
          ) : (
            <button
              onClick={() => canNext && setStep(s => s + 1)}
              disabled={!canNext}
              className="btn-primary text-sm px-5 py-2 flex items-center gap-2 disabled:opacity-40"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ─── Summary view ───
  return <ProfileSummary profile={profile} onEdit={startEditing} />;
}

function ProfileSummary({ profile, onEdit }: { profile: InvestorProfile; onEdit: () => void }) {
  const info = ARCHETYPES[profile.archetype];
  const flags = disciplineFlags(profile);
  const updated = new Date(profile.updatedAt);

  const facts: { label: string; value: string }[] = [
    { label: 'Experience', value: EXPERIENCE_OPTIONS.find(o => o.value === profile.experience)?.label ?? '' },
    { label: 'Time commitment', value: TIME_OPTIONS.find(o => o.value === profile.timeCommitment)?.label ?? '' },
    { label: 'Primary goal', value: GOAL_OPTIONS.find(o => o.value === profile.primaryGoal)?.label ?? '' },
    { label: 'Time horizon', value: HORIZON_OPTIONS.find(o => o.value === profile.timeHorizon)?.label ?? '' },
    { label: 'Risk tolerance', value: RISK_OPTIONS.find(o => o.value === profile.riskTolerance)?.label ?? '' },
    { label: 'Max drawdown tolerated', value: `${profile.maxDrawdown}%` },
    {
      label: 'On a 30% drop',
      value: REACTION_OPTIONS.find(o => o.value === profile.dropReaction)?.label ?? '',
    },
    {
      label: 'Declared strategy',
      value: STRATEGY_OPTIONS.find(o => o.value === profile.intendedStrategy)?.label ?? '',
    },
  ];

  const alloc = info.suggestedAllocation;
  const allocRows: { label: string; pct: number; color: string }[] = [
    { label: 'BTC', pct: alloc.btc, color: 'bg-orange-500/70' },
    { label: 'ETH', pct: alloc.eth, color: 'bg-blue-500/70' },
    { label: 'Alts', pct: alloc.alts, color: 'bg-purple-500/70' },
    { label: 'Stables', pct: alloc.stables, color: 'bg-emerald-500/70' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-xl font-semibold text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-lens-accent" />
            Investor Profile
          </h3>
          <p className="text-sm text-lens-muted mt-1">
            Saved {updated.toLocaleDateString()} · this baseline powers alignment analysis & rebalancing.
          </p>
        </div>
        <button onClick={onEdit} className="btn-secondary text-sm px-4 py-2 flex items-center gap-2">
          <Pencil className="w-4 h-4" />
          Edit
        </button>
      </div>

      {/* Archetype card */}
      <div className="glass-card p-6 border-l-2 border-lens-accent">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-4 h-4 text-lens-accent" />
          <p className="text-xs uppercase tracking-widest text-lens-accent font-semibold">Your archetype</p>
        </div>
        <h4 className="text-2xl font-bold text-white">{info.label}</h4>
        <p className="text-sm text-lens-text italic mt-1">{info.tagline}</p>
        <p className="text-sm text-lens-muted mt-3">{info.description}</p>
      </div>

      {/* Facts */}
      <div className="glass-card p-6">
        <h4 className="text-sm font-semibold text-white mb-4 uppercase tracking-wide">Profile</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
          {facts.map(f => (
            <div key={f.label} className="flex items-center justify-between border-b border-lens-border/50 pb-2">
              <span className="text-sm text-lens-muted">{f.label}</span>
              <span className="text-sm font-medium text-lens-text text-right">{f.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested allocation */}
      <div className="glass-card p-6">
        <h4 className="text-sm font-semibold text-white mb-1 uppercase tracking-wide">Suggested allocation</h4>
        <p className="text-xs text-lens-muted mb-4">Starting point for your archetype — editable when rebalancing lands (Tier 2).</p>
        <div className="space-y-3">
          {allocRows.map(row => (
            <div key={row.label} className="flex items-center gap-3">
              <span className="w-14 text-sm text-lens-text">{row.label}</span>
              <div className="flex-1 h-2.5 rounded-full bg-lens-bg overflow-hidden">
                <div className={`h-full rounded-full ${row.color}`} style={{ width: `${row.pct}%` }} />
              </div>
              <span className="w-10 text-right text-sm font-medium text-lens-text">{row.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Rules */}
      <div className="glass-card p-6">
        <h4 className="text-sm font-semibold text-white mb-4 uppercase tracking-wide">Your committed rules</h4>
        {profile.statedRules.length === 0 ? (
          <p className="text-sm text-lens-muted">No rules declared yet — the Guru works best when it can quote you back to yourself.</p>
        ) : (
          <ul className="space-y-2">
            {profile.statedRules.map(rule => (
              <li key={rule} className="flex items-start gap-2 text-sm text-lens-text">
                <Check className="w-4 h-4 text-lens-accent flex-shrink-0 mt-0.5" />
                {rule}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Coaching flags */}
      {flags.length > 0 && (
        <div className="glass-card p-6 border-l-2 border-amber-500/60">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h4 className="text-sm font-semibold text-white uppercase tracking-wide">Coaching focus areas</h4>
          </div>
          <p className="text-sm text-lens-muted mb-3">
            Patterns you reported yourself. The Guru will cross-check these against your actual trade history:
          </p>
          <div className="flex flex-wrap gap-2">
            {flags.map(b => (
              <span key={b} className="px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30">
                {BEHAVIOR_OPTIONS.find(o => o.value === b)?.label ?? b}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
