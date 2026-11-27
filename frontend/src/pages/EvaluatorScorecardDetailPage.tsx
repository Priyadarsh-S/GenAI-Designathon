import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  History,
  MessageSquareCode,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { ScorecardView } from '@/components/ui/ScorecardView';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
import type { IntegrityEvent, Scorecard, SessionDetail } from '@/types/api';

export function EvaluatorScorecardDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const [scorecard, setScorecard] = useState<Scorecard | null>(null);
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [integrityEvents, setIntegrityEvents] = useState<IntegrityEvent[]>([]);
  const [notes, setNotes] = useState('');
  const [overrideScore, setOverrideScore] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    setLoading(true);
    Promise.all([
      api.getScorecard(sessionId),
      api.getSession(sessionId).catch(() => null),
      api.listIntegrityEvents(sessionId).catch(() => [] as IntegrityEvent[]),
    ])
      .then(([card, sess, events]) => {
        setScorecard(card);
        setNotes(card.evaluator_notes || '');
        setOverrideScore(
          card.evaluator_override_score !== null && card.evaluator_override_score !== undefined
            ? String(card.evaluator_override_score)
            : '',
        );
        setSession(sess);
        setIntegrityEvents(events);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load scorecard details.');
      })
      .finally(() => setLoading(false));
  }, [sessionId]);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId) return;
    setSaving(true);
    setError(null);
    setSavedBanner(null);

    const parsedOverride = overrideScore.trim() === '' ? null : Number(overrideScore);
    if (parsedOverride !== null && (Number.isNaN(parsedOverride) || parsedOverride < 0 || parsedOverride > 100)) {
      setError('Override score must be between 0 and 100.');
      setSaving(false);
      return;
    }

    try {
      const updated = await api.reviewScorecard(sessionId, {
        evaluator_notes: notes,
        evaluator_override_score: parsedOverride,
      });
      setScorecard(updated);
      setSavedBanner('Evaluator review & override saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save review.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="py-12 text-center text-sm text-slate-500 animate-pulse">
          Loading scorecard audit trail...
        </div>
      </AppLayout>
    );
  }

  if (!scorecard) {
    return (
      <AppLayout>
        <div className="card max-w-lg mx-auto text-center py-10 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Scorecard Not Found</h2>
          <p className="text-xs text-slate-500">{error || 'Unable to locate this session scorecard.'}</p>
          <button type="button" onClick={() => navigate('/evaluator')} className="btn-primary text-xs">
            Back to Scorecards
          </button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/evaluator')}
            className="btn-secondary text-xs inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Scorecards
          </button>
          <div className="text-xs font-mono text-slate-500 bg-white/70 px-3 py-1 rounded-full border border-slate-200/80">
            Session ID: {scorecard.session_id}
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {savedBanner && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {savedBanner}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left 8 cols: Explainable Scorecard + Prompt Timeline + Code */}
          <div className="xl:col-span-8 space-y-6">
            <ScorecardView scorecard={scorecard} />

            {/* Prompt & Revision Trail */}
            {session && (
              <div className="card space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Prompt & Code Evolution ({session.revisions.length} revisions)
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-slate-500">Language: {session.language}</span>
                </div>

                {session.revisions.length === 0 ? (
                  <p className="text-xs text-slate-500">No prompt revisions recorded for this session.</p>
                ) : (
                  <div className="space-y-3">
                    {session.revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white/75 border border-slate-200/80 rounded-xl p-4 space-y-2.5 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Revision #{rev.revision_number}
                            </span>
                            <span className="badge-blue text-[10px]">{rev.phase}</span>
                            <span className="text-[11px] font-mono text-slate-500">
                              {rev.ai_provider}/{rev.ai_model}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {formatNumber(rev.prompt_tokens)} in + {formatNumber(rev.completion_tokens)} out ·{' '}
                            <span className="text-emerald-600 font-semibold">-{formatNumber(rev.saved_tokens)} saved</span>
                          </div>
                        </div>

                        <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                          <div className="text-[10px] uppercase tracking-wider text-indigo-700 font-bold mb-1 flex items-center gap-1">
                            <MessageSquareCode className="w-3 h-3" />
                            Candidate Prompt
                          </div>
                          <p className="text-xs text-slate-800 whitespace-pre-wrap">{rev.prompt_text}</p>
                        </div>

                        {rev.efficiency_hints && rev.efficiency_hints.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {rev.efficiency_hints.map((h, i) => (
                              <span
                                key={i}
                                className="text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2 py-0.5 rounded-md"
                              >
                                {h}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Final Submitted Code */}
                <div className="pt-2 border-t border-slate-200/80">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 mb-2">
                    <Code2 className="w-4 h-4 text-emerald-600" />
                    Final Submitted Code
                  </div>
                  <pre className="bg-slate-50/90 border border-slate-200 rounded-xl p-3.5 text-xs font-mono text-slate-800 overflow-x-auto max-h-72">
                    {session.current_code || '// Empty submission'}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Right 4 cols: Evaluator Review Form & Integrity Audit Trail */}
          <div className="xl:col-span-4 space-y-6">
            <form onSubmit={handleSaveReview} className="card space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Evaluator Review & Override</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add qualitative feedback or adjust the automated score if manual inspection warrants it.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Override Score (0–100, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={overrideScore}
                  onChange={(e) => setOverrideScore(e.target.value)}
                  placeholder={`Leave blank to keep auto score (${scorecard.total_score.toFixed(1)})`}
                  className="input font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Evaluator Notes
                </label>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations on prompt strategy, debugging speed, edge-case handling..."
                  className="input resize-none text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn-primary w-full flex items-center justify-center gap-2 text-xs py-2.5"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving Review...' : 'Save Review'}
              </button>
            </form>

            {/* Integrity & Proctoring Audit Trail */}
            <div className="card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-bold text-slate-900">Integrity Audit Trail</h3>
                </div>
                <span className="text-xs font-mono text-slate-500">{integrityEvents.length} events</span>
              </div>

              {integrityEvents.length === 0 ? (
                <p className="text-xs text-slate-500">No proctoring anomalies or events recorded.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {integrityEvents.map((ev) => {
                    const sevBadge =
                      ev.severity === 'flag'
                        ? 'badge-red'
                        : ev.severity === 'warning'
                          ? 'badge-yellow'
                          : 'badge-blue';
                    return (
                      <div
                        key={ev.id}
                        className="bg-white/75 border border-slate-200/80 rounded-xl p-2.5 text-xs space-y-1 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-800">{ev.event_type}</span>
                          <span className={`${sevBadge} text-[10px] uppercase`}>{ev.severity}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{formatDateTime(ev.created_at)}</div>
                        {ev.metadata_json && Object.keys(ev.metadata_json).length > 0 && (
                          <div className="text-[10px] font-mono text-slate-500 truncate">
                            {JSON.stringify(ev.metadata_json)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
