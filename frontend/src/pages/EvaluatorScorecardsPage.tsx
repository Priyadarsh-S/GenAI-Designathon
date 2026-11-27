import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Coins,
  Cpu,
  Download,
  ExternalLink,
  FileJson,
  Search,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { api, ApiError } from '@/lib/api';
import { formatCurrencyUsd, formatDateTime, formatNumber } from '@/lib/format';
import type { CostAnalyticsSummary, Scorecard } from '@/types/api';

export function EvaluatorScorecardsPage() {
  const [scorecards, setScorecards] = useState<Scorecard[]>([]);
  const [analytics, setAnalytics] = useState<CostAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'efficiency' | 'tokens'>('score');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.listScorecards(), api.getAnalytics()])
      .then(([cards, summary]) => {
        setScorecards(cards);
        setAnalytics(summary);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load evaluator scorecards.');
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scorecards.filter((c) => {
      if (!q) return true;
      return (
        (c.candidate_name || '').toLowerCase().includes(q) ||
        (c.candidate_email || '').toLowerCase().includes(q) ||
        (c.challenge_title || '').toLowerCase().includes(q) ||
        c.session_id.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'efficiency') return b.efficiency_ratio - a.efficiency_ratio;
      if (sortBy === 'tokens') return a.total_tokens_used - b.total_tokens_used;
      const aScore = a.evaluator_override_score ?? a.total_score;
      const bScore = b.evaluator_override_score ?? b.total_score;
      return bScore - aScore;
    });
  }, [scorecards, search, sortBy]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await api.downloadScorecardsExcel();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Excel export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const data = await api.exportScorecardsJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'candidate_scorecards.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'JSON export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="card bg-gradient-to-r from-white/80 via-white/70 to-indigo-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50/90 border border-indigo-200/80 px-3 py-1 rounded-full mb-2 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              Evaluator Review Console
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Candidate Scorecards
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Inspect explainable rubric scores, prompt revision trails, proctoring logs, and override final grades.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/evaluator/analytics" className="btn-secondary text-xs inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              Cost & Efficiency Charts
            </Link>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportJson}
              className="btn-secondary text-xs inline-flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-600" />
              Export JSON
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportExcel}
              className="btn-primary text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Exporting...' : 'Export Excel (.xlsx)'}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* KPI Summary Strip */}
        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Users className="w-3.5 h-3.5 text-indigo-500" />
                Sessions Scored
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {analytics.total_sessions_scored}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Average Score
              </div>
              <div className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">
                {analytics.average_score.toFixed(1)}
                <span className="text-xs font-normal text-slate-400"> / 100</span>
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Cpu className="w-3.5 h-3.5 text-blue-500" />
                Avg Tokens Used
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {formatNumber(Math.round(analytics.average_tokens_used))}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Zap className="w-3.5 h-3.5 text-emerald-500" />
                Avg Tokens Saved
              </div>
              <div className="text-2xl font-bold text-emerald-600 tabular-nums mt-1">
                {formatNumber(Math.round(analytics.average_tokens_saved))}
              </div>
            </div>
            <div className="card-hover p-4 col-span-2 lg:col-span-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                Total AI Spend
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {formatCurrencyUsd(analytics.total_estimated_cost_usd)}
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by candidate, email, challenge..."
              className="input pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs text-slate-500 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'score' | 'efficiency' | 'tokens')}
              className="bg-white/80 backdrop-blur-md border border-slate-200/80 rounded-xl px-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 focus:border-indigo-300 shadow-sm"
            >
              <option value="score">Highest Final Score</option>
              <option value="efficiency">Highest Efficiency Ratio</option>
              <option value="tokens">Lowest Token Usage</option>
            </select>
          </div>
        </div>

        {/* Scorecards Table */}
        <div className="card p-0 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500 animate-pulse">
              Loading candidate scorecards...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No scorecards match your filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-white/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Challenge</th>
                    <th className="px-4 py-3 text-right">Prompt (50)</th>
                    <th className="px-4 py-3 text-right">Tests (30)</th>
                    <th className="px-4 py-3 text-right">Debug (20)</th>
                    <th className="px-4 py-3 text-right">Final Score</th>
                    <th className="px-4 py-3 text-right">Tokens Used / Saved</th>
                    <th className="px-4 py-3 text-right">Eff. Ratio</th>
                    <th className="px-4 py-3">Review</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 text-xs">
                  {filtered.map((card) => {
                    const effective = card.evaluator_override_score ?? card.total_score;
                    const promptSum = card.prompt_quality_score + card.prompt_improvement_score;
                    const scoreClass =
                      effective >= 80
                        ? 'text-emerald-600'
                        : effective >= 60
                          ? 'text-amber-600'
                          : 'text-red-600';

                    return (
                      <tr key={card.id} className="hover:bg-indigo-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {card.candidate_name || 'Candidate'}
                          </div>
                          <div className="text-[11px] text-slate-500">{card.candidate_email || card.session_id}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800 font-medium">{card.challenge_title || 'Challenge'}</div>
                          <div className="text-[11px] text-slate-500">{formatDateTime(card.updated_at)}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {promptSum.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {card.test_cases_score.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                          {card.debug_test_cases_score.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`font-bold font-mono tabular-nums text-sm ${scoreClass}`}>
                            {effective.toFixed(1)}
                          </span>
                          {card.evaluator_override_score !== null && (
                            <span className="block text-[10px] text-amber-600 font-medium">
                              Auto: {card.total_score.toFixed(1)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="text-slate-700">{formatNumber(card.total_tokens_used)}</div>
                          <div className="text-[11px] text-emerald-600 font-medium">
                            -{formatNumber(card.tokens_saved)} saved
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-indigo-600">
                          {card.efficiency_ratio.toFixed(1)}
                        </td>
                        <td className="px-4 py-3">
                          {card.reviewed_by ? (
                            <span className="badge-green text-[10px]">Reviewed</span>
                          ) : (
                            <span className="badge-yellow text-[10px]">Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/evaluator/scorecards/${card.session_id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200/80 text-[11px] font-semibold transition-all duration-200 shadow-sm hover:-translate-y-0.5"
                          >
                            Inspect
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
