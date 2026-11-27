import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Coins,
  Cpu,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { AppLayout } from '@/components/layout/AppLayout';
import { api, ApiError } from '@/lib/api';
import { formatCurrencyUsd, formatNumber } from '@/lib/format';
import type { CostAnalyticsSummary } from '@/types/api';

export function EvaluatorAnalyticsPage() {
  const [analytics, setAnalytics] = useState<CostAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics()
      .then(setAnalytics)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load cost analytics.');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="card bg-gradient-to-r from-white/80 via-white/70 to-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50/90 border border-indigo-200/80 px-3 py-1 rounded-full mb-2 shadow-sm">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
              Cost & Prompt Efficiency Analytics
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Token Economics & Cohort Comparison
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Identify candidates who achieve maximum correctness and debugging precision with minimal token burn.
            </p>
          </div>
          <Link to="/evaluator" className="btn-secondary text-xs inline-flex items-center gap-1.5 self-start sm:self-center shrink-0">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Scorecards
          </Link>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading || !analytics ? (
          <div className="card py-16 text-center text-sm text-slate-500 animate-pulse">
            Computing cohort efficiency telemetry...
          </div>
        ) : (
          <>
            {/* Top Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card-hover">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  Cohort Avg Score
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                  {analytics.average_score.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Across {analytics.total_sessions_scored} scored sessions
                </div>
              </div>
              <div className="card-hover">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Cpu className="w-4 h-4 text-indigo-500" />
                  Avg Tokens Consumed
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatNumber(Math.round(analytics.average_tokens_used))}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Per candidate assessment</div>
              </div>
              <div className="card-hover">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  Avg Tokens Saved
                </div>
                <div className="text-3xl font-bold text-emerald-600 tabular-nums mt-1">
                  {formatNumber(Math.round(analytics.average_tokens_saved))}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Via diff-based context reduction</div>
              </div>
              <div className="card-hover">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                  <Coins className="w-4 h-4 text-amber-500" />
                  Total AI Spend
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCurrencyUsd(analytics.total_estimated_cost_usd)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Blended LLM API cost</div>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Rubric Score Breakdown Stacked Bar */}
              <div className="card space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Rubric Score Breakdown by Candidate</h2>
                  <p className="text-xs text-slate-500">
                    Prompt Quality (40) + Improvement (10) + Test Cases (30) + Debug (20)
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.candidates} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="candidate_name"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        angle={-15}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '10px',
                          fontSize: '12px',
                          boxShadow: '0 8px 24px rgba(99, 102, 241, 0.12)',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="prompt_quality_score" name="Prompt Quality" stackId="a" fill="#6366f1" />
                      <Bar dataKey="prompt_improvement_score" name="Improvement" stackId="a" fill="#8b5cf6" />
                      <Bar dataKey="test_cases_score" name="Test Cases" stackId="a" fill="#10b981" />
                      <Bar dataKey="debug_test_cases_score" name="Debug Suite" stackId="a" fill="#f59e0b" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Token Consumption vs Saved */}
              <div className="card space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Tokens Used vs. Context Optimizer Savings</h2>
                  <p className="text-xs text-slate-500">
                    Lower tokens used and higher tokens saved indicate disciplined prompt engineering.
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.candidates} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="candidate_name"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        angle={-15}
                        textAnchor="end"
                        interval={0}
                      />
                      <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '10px',
                          fontSize: '12px',
                          boxShadow: '0 8px 24px rgba(99, 102, 241, 0.12)',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="total_tokens_used" name="Tokens Used" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="tokens_saved" name="Tokens Saved" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Score vs Token Burn Scatter */}
              <div className="card space-y-3 lg:col-span-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Efficiency Frontier: Total Score vs. Token Consumption
                  </h2>
                  <p className="text-xs text-slate-500">
                    Top-left quadrant represents optimal engineers: high rubric score with low token burn.
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 15, right: 20, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        dataKey="total_tokens_used"
                        name="Tokens Used"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                      />
                      <YAxis
                        type="number"
                        dataKey="total_score"
                        name="Total Score"
                        domain={[0, 100]}
                        tick={{ fill: '#64748b', fontSize: 11 }}
                      />
                      <ZAxis type="number" dataKey="efficiency_ratio" range={[80, 400]} name="Efficiency" />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '10px',
                          fontSize: '12px',
                          boxShadow: '0 8px 24px rgba(99, 102, 241, 0.12)',
                        }}
                        formatter={(val: unknown, name: string) => [String(val), name]}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.candidate_name || 'Candidate'
                        }
                      />
                      <Scatter name="Candidates" data={analytics.candidates} fill="#6366f1" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
