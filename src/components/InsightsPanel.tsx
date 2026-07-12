import React from 'react';
import {
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle, Info,
  Zap, Shield, DollarSign, Brain, Clock, PieChart
} from 'lucide-react';
import type { Insight } from '../utils/insights';

interface Props {
  insights: Insight[];
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  performance: TrendingUp,
  allocation: PieChart,
  risk: Shield,
  behavior: Brain,
  fees: DollarSign,
  tax: Clock,
  general: Info,
};

const SEVERITY_COLORS: Record<string, { bg: string; border: string; icon: string; text: string }> = {
  success: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    icon: 'text-emerald-400',
    text: 'text-emerald-400',
  },
  warning: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    icon: 'text-amber-400',
    text: 'text-amber-400',
  },
  danger: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    icon: 'text-red-400',
    text: 'text-red-400',
  },
  info: {
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30',
    icon: 'text-cyan-400',
    text: 'text-cyan-400',
  },
};

const SEVERITY_ICONS: Record<string, React.ElementType> = {
  success: CheckCircle,
  warning: AlertTriangle,
  danger: TrendingDown,
  info: Info,
};

export default function InsightsPanel({ insights }: Props) {
  if (insights.length === 0) {
    return (
      <div className="glass-card p-12 text-center animate-fade-in">
        <Brain className="w-16 h-16 text-lens-muted mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-white mb-2">No Insights Available</h3>
        <p className="text-lens-muted">Import your transaction data to generate AI-powered portfolio insights.</p>
      </div>
    );
  }

  // Group by category
  const byCategory: Record<string, Insight[]> = {};
  for (const insight of insights) {
    if (!byCategory[insight.category]) byCategory[insight.category] = [];
    byCategory[insight.category].push(insight);
  }

  const categories = Object.keys(byCategory);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-2">
          <Zap className="w-6 h-6 text-yellow-400" />
          <h2 className="text-xl font-bold text-white">AI Portfolio Analyst</h2>
        </div>
        <p className="text-lens-muted">
          Automatically generated insights from your portfolio data. These are informational observations, not financial advice.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map(category => {
          const categoryInsights = byCategory[category];
          const Icon = CATEGORY_ICONS[category] || Info;
          
          return (
            <div key={category} className="glass-card p-6">
              <div className="flex items-center gap-2 mb-4">
                <Icon className="w-5 h-5 text-lens-accent" />
                <h3 className="font-semibold text-white capitalize">{category} Insights</h3>
                <span className="ml-auto text-xs text-lens-muted bg-lens-bg px-2 py-1 rounded-full">
                  {categoryInsights.length}
                </span>
              </div>
              
              <div className="space-y-3">
                {categoryInsights.map((insight, i) => {
                  const colors = SEVERITY_COLORS[insight.severity] || SEVERITY_COLORS.info;
                  const SeverityIcon = SEVERITY_ICONS[insight.severity] || Info;
                  
                  return (
                    <div key={i} className={`p-4 rounded-lg border ${colors.bg} ${colors.border}`}>
                      <div className="flex items-start gap-3">
                        <SeverityIcon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${colors.icon}`} />
                        <div className="flex-1">
                          <h4 className={`font-medium text-sm mb-1 ${colors.text}`}>
                            {insight.title}
                          </h4>
                          <p className="text-sm text-lens-text-secondary leading-relaxed">
                            {insight.message}
                          </p>
                          {insight.metric && insight.value !== undefined && (
                            <div className="mt-2 text-xs font-mono text-lens-muted">
                              {insight.metric}: {typeof insight.value === 'number' ? insight.value.toLocaleString() : insight.value}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
