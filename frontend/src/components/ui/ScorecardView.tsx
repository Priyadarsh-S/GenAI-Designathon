import { Award, CheckCircle2, Coins, Cpu, Sparkles, Zap } from 'lucide-react';
import { formatCurrencyUsd, formatDateTime, formatNumber } from '@/lib/format';
import type { Scorecard } from '@/types/api';

interface ScorecardViewProps {
  scorecard: Scorecard;
  compact?: boolean;
}

export function ScorecardView({ scorecard, compact = false }: ScorecardViewProps) {
  const components = scorecard.explanation?.components ?? [
    {
      category: 'Prompt Quality',
      score: scorecard.prompt_quality_score,
      max_score: 40,
      rationale: 'Evaluates clarity, constraints, edge-case coverage, and conciseness.',
      evidence: [],
    },
    {
      category: 'Prompt Improvement',
      score: scorecard.prompt_improvement_score,
      max_score: 10,
      rationale: 'Measures iterative refinement based on test feedback and debugging signals.',
      evidence: [],
    },
    {
      category: 'Test Cases',
      score: scorecard.test_cases_score,
      max_score: 30,
      rationale: 'Functional correctness across public and hidden test suites.',
      evidence: [],
    },
    {
      category: 'Debug Test Cases',
      score: scorecard.debug_test_cases_score,
      max_score: 20,
      rationale: 'Ability to isolate and resolve the controlled regression bug.',
      evidence: [],
    },
  ];

  const effectiveScore =
    scorecard.evaluator_override_score !== null && scorecard.evaluator_override_score !== undefined
      ? scorecard.evaluator_override_score
      : scorecard.total_score;

  const scoreColor =
    effectiveScore >= 80
      ? 'text-emerald-600'
      : effectiveScore >= 60
        ? 'text-amber-600'
        : 'text-red-600';

  return (
    <div className="space-y-5">
      {/* Top Hero Summary */}
      <div className="card bg-gradient-to-br from-white/80 to-indigo-50/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">
              <Award className="w-4 h-4" />
              Explainable Assessment Scorecard
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {scorecard.challenge_title || 'Coding Assessment'}
            </h2>
            {(scorecard.candidate_name || scorecard.candidate_email) && (
              <p className="text-sm text-slate-600 mt-0.5">
                {scorecard.candidate_name} {scorecard.candidate_email ? `· ${scorecard.candidate_email}` : ''}
              </p>
            )}
            <p className="text-xs text-slate-500 mt-1">
              Scored {formatDateTime(scorecard.updated_at)}
              {scorecard.reviewed_by ? ` · Reviewed by ${scorecard.reviewed_by}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-5 bg-white/80 backdrop-blur-md border border-white/80 shadow-sm rounded-2xl px-5 py-3.5">
            <div>
              <div className="text-xs text-slate-500 uppercase tracking-wider font-medium">Final Score</div>
              <div className={`text-3xl font-bold tabular-nums ${scoreColor}`}>
                {effectiveScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </div>
              {scorecard.evaluator_override_score !== null && (
                <div className="text-[11px] text-amber-600 font-medium mt-0.5">
                  Override active (Auto: {scorecard.total_score.toFixed(1)})
                </div>
              )}
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div>
              <div className="text-xs text-slate-500 uppercase tracking-wider font-medium">Efficiency Ratio</div>
              <div className="text-2xl font-bold text-indigo-600 tabular-nums">
                {scorecard.efficiency_ratio.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-500">pts / 1k tokens</div>
            </div>
          </div>
        </div>

        {/* Token & Cost Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-200/70">
          <div className="bg-white/70 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Cpu className="w-3.5 h-3.5 text-indigo-500" />
              Tokens Used
            </div>
            <div className="text-base font-bold text-slate-800 tabular-nums mt-0.5">
              {formatNumber(scorecard.total_tokens_used)}
            </div>
          </div>
          <div className="bg-white/70 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
              Tokens Saved
            </div>
            <div className="text-base font-bold text-emerald-600 tabular-nums mt-0.5">
              {formatNumber(scorecard.tokens_saved)}
            </div>
          </div>
          <div className="bg-white/70 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              Est. AI Cost
            </div>
            <div className="text-base font-bold text-slate-800 tabular-nums mt-0.5">
              {formatCurrencyUsd(scorecard.estimated_cost_usd)}
            </div>
          </div>
          <div className="bg-white/70 rounded-xl px-3.5 py-2.5 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Sparkles className="w-3.5 h-3.5 text-violet-500" />
              Prompt Score
            </div>
            <div className="text-base font-bold text-slate-800 tabular-nums mt-0.5">
              {(scorecard.prompt_quality_score + scorecard.prompt_improvement_score).toFixed(1)} / 50
            </div>
          </div>
        </div>
      </div>

      {/* Rubric Breakdown Cards */}
      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
        {components.map((comp) => {
          const pct = comp.max_score > 0 ? Math.min(100, (comp.score / comp.max_score) * 100) : 0;
          const barColor =
            pct >= 80 ? 'bg-emerald-500' : pct >= 55 ? 'bg-indigo-500' : 'bg-amber-500';

          return (
            <div key={comp.category} className="card-hover flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold text-slate-900">{comp.category}</h3>
                  <span className="text-sm font-bold tabular-nums text-slate-900">
                    {comp.score.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-500">/ {comp.max_score}</span>
                  </span>
                </div>

                <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden mb-3">
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{comp.rationale}</p>
              </div>

              {comp.evidence && comp.evidence.length > 0 && (
                <ul className="mt-3 pt-3 border-t border-slate-200/70 space-y-1.5">
                  {comp.evidence.map((ev, idx) => (
                    <li key={idx} className="flex items-start gap-1.5 text-xs text-slate-600">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Evaluator Notes if present */}
      {scorecard.evaluator_notes && (
        <div className="card bg-indigo-50/70 border-indigo-200/80">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700 mb-1">
            Evaluator Notes
          </div>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{scorecard.evaluator_notes}</p>
        </div>
      )}
    </div>
  );
}
