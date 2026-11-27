import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  Clock,
  FileCode2,
  FlaskConical,
  History,
  Play,
  RotateCcw,
  Save,
  Send,
  Shield,
  Terminal,
  XCircle,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PhaseStepper } from '@/components/ui/PhaseStepper';
import { ScorecardView } from '@/components/ui/ScorecardView';
import { AiAssistantPanel } from '@/components/workspace/AiAssistantPanel';
import { TokenMeterPanel } from '@/components/workspace/TokenMeterPanel';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError, buildTelemetryWsUrl } from '@/lib/api';
import {
  formatDurationSeconds,
  formatTimeOnly,
  monacoLanguage,
  phaseBadgeMeta,
  saveRecentSession,
} from '@/lib/format';
import type {
  Challenge,
  ExecutionRun,
  Scorecard,
  SessionDetail,
  TokenMeter,
} from '@/types/api';

type LeftTab = 'problem' | 'tests' | 'revisions';

export function WorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user, health } = useAuth();

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [executions, setExecutions] = useState<ExecutionRun[]>([]);
  const [scorecard, setScorecard] = useState<Scorecard | null>(() => {
    if (!sessionId) return null;
    try {
      const cached = sessionStorage.getItem(`scorecard_${sessionId}`);
      return cached ? (JSON.parse(cached) as Scorecard) : null;
    } catch {
      return null;
    }
  });

  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [leftTab, setLeftTab] = useState<LeftTab>('problem');
  const [autoInjectOnPass, setAutoInjectOnPass] = useState(true);

  const [runningTests, setRunningTests] = useState(false);
  const [sendingPrompt, setSendingPrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [compressionSuggestion, setCompressionSuggestion] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [liveMeter, setLiveMeter] = useState<TokenMeter | null>(null);

  const lastIntegrityRef = useRef<number>(0);

  const loadWorkspace = useCallback(async () => {
    if (!sessionId) return;
    try {
      const [sessData, execData, challengesList] = await Promise.all([
        api.getSession(sessionId),
        api.listExecutions(sessionId),
        api.listChallenges().catch(() => [] as Challenge[]),
      ]);
      setSession(sessData);
      setCode(sessData.current_code);
      setNotes(sessData.autosave_notes || '');
      setRemainingSeconds(sessData.remaining_seconds);
      setLiveMeter(sessData.token_meter);
      setLastSavedAt(sessData.last_autosave_at);
      setDirty(false);
      setExecutions(execData);

      const matched = challengesList.find((c) => c.id === sessData.challenge_id) || null;
      setChallenge(matched);
      saveRecentSession(
        sessData.id,
        matched?.title || sessData.metadata?.challenge_title || 'Assessment Session',
        sessData.language,
      );

      if (sessData.phase === 'SUBMITTED' && !scorecard && (user?.role === 'admin' || user?.role === 'evaluator')) {
        api.getScorecard(sessData.id).then(setScorecard).catch(() => {});
      }
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to load workspace session.');
    } finally {
      setLoading(false);
    }
  }, [sessionId, user?.role]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Countdown timer
  useEffect(() => {
    if (!session || session.status !== 'active') return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session?.status]);

  // WebSocket live telemetry
  useEffect(() => {
    if (!sessionId) return;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(buildTelemetryWsUrl(sessionId));
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (
            (msg.event === 'token_meter_snapshot' || msg.event === 'token_meter_update') &&
            msg.data
          ) {
            setLiveMeter(msg.data as TokenMeter);
          }
        } catch {
          // ignore malformed ws message
        }
      };
    } catch {
      setWsConnected(false);
    }
    return () => {
      ws?.close();
    };
  }, [sessionId]);

  // Proctoring / Integrity event listeners (debounced)
  useEffect(() => {
    if (!sessionId || !session || session.status !== 'active') return;

    const recordEvent = (eventType: string, severity: 'info' | 'warning' | 'flag', metadata = {}) => {
      const now = Date.now();
      if (now - lastIntegrityRef.current < 3000) return;
      lastIntegrityRef.current = now;
      api.logIntegrityEvent(sessionId, { event_type: eventType, severity, metadata }).catch(() => {});
    };

    const onVisibility = () => {
      if (document.hidden) {
        recordEvent('tab_switch', 'warning', { timestamp: new Date().toISOString() });
      }
    };

    const onBlur = () => {
      recordEvent('focus_lost', 'info', { timestamp: new Date().toISOString() });
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [sessionId, session?.status]);

  // Autosave debounce
  const handleSave = useCallback(
    async (silent = false) => {
      if (!sessionId || !session || session.status !== 'active') return;
      setSaving(true);
      try {
        const updated = await api.autosaveSession(sessionId, code, notes);
        setLastSavedAt(updated.last_autosave_at);
        setDirty(false);
        if (!silent) {
          setBannerNotice('Workspace autosaved.');
          setTimeout(() => setBannerNotice(null), 2000);
        }
      } catch (err) {
        if (!silent) {
          setBannerError(err instanceof ApiError ? err.message : 'Autosave failed.');
        }
      } finally {
        setSaving(false);
      }
    },
    [sessionId, session, code, notes],
  );

  useEffect(() => {
    if (!dirty || !session || session.status !== 'active') return;
    const t = window.setTimeout(() => {
      handleSave(true);
    }, 6000);
    return () => window.clearTimeout(t);
  }, [dirty, code, notes, session, handleSave]);

  const latestRun = executions.length > 0 ? executions[executions.length - 1] : null;

  const lastErrorSnippet = useMemo(() => {
    if (!latestRun) return null;
    if (latestRun.stderr && latestRun.stderr.trim()) {
      return latestRun.stderr.trim().slice(0, 1200);
    }
    const failed = latestRun.test_results.filter((t) => !t.passed);
    if (failed.length === 0) return null;
    return failed
      .slice(0, 3)
      .map((f) => `${f.test_name}: ${f.error || `expected ${JSON.stringify(f.expected_output)}, got ${JSON.stringify(f.actual_output)}`}`)
      .join('\n');
  }, [latestRun]);

  const handleRunTests = async (runType: 'public' | 'submit' | 'debug') => {
    if (!sessionId || !session) return;
    setRunningTests(true);
    setBannerError(null);
    setBannerNotice(null);
    try {
      const res = await api.executeTests(sessionId, {
        code,
        run_type: runType,
        auto_inject_bug_on_pass: autoInjectOnPass,
      });
      setExecutions((prev) => [...prev, res]);
      setLeftTab('tests');

      if (res.bug_injected) {
        const refreshed = await api.getSession(sessionId);
        setSession(refreshed);
        setCode(refreshed.current_code);
        setDirty(false);
        setBannerNotice(
          `Phase 2 Triggered: "${res.bug_title || 'Controlled Bug'}" has been injected into your code. Diagnose the regression and run the Debug Suite!`,
        );
      }
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Code execution failed.');
    } finally {
      setRunningTests(false);
    }
  };

  const handleManualInjectBug = async () => {
    if (!sessionId) return;
    setBannerError(null);
    try {
      const updated = await api.injectBug(sessionId);
      setSession(updated);
      setCode(updated.current_code);
      setDirty(false);
      setBannerNotice('Controlled regression bug injected! Switch to debugging and run Debug Suite.');
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Unable to inject bug.');
    }
  };

  const handleSendPrompt = async (payload: {
    prompt: string;
    provider: string;
    includeLastError: boolean;
  }) => {
    if (!sessionId) return;
    setSendingPrompt(true);
    setBannerError(null);
    try {
      const resp = await api.sendPrompt(sessionId, {
        prompt: payload.prompt,
        current_code: code,
        provider: payload.provider,
        ...(payload.includeLastError && lastErrorSnippet ? { include_last_error: lastErrorSnippet } : {}),
      });
      setCompressionSuggestion(resp.compression_suggestion);
      setLiveMeter(resp.token_meter);
      const refreshed = await api.getSession(sessionId);
      setSession(refreshed);
      if (resp.generated_code) {
        setCode(resp.generated_code);
        setDirty(false);
      }
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'AI prompt failed.');
    } finally {
      setSendingPrompt(false);
    }
  };

  const handleSubmitAssessment = async () => {
    if (!sessionId) return;
    setSubmitting(true);
    setBannerError(null);
    try {
      await api.autosaveSession(sessionId, code, notes);
      const card = await api.submitSession(sessionId);
      setScorecard(card);
      try {
        sessionStorage.setItem(`scorecard_${sessionId}`, JSON.stringify(card));
      } catch {
        // ignore
      }
      const refreshed = await api.getSession(sessionId);
      setSession(refreshed);
      setConfirmSubmitOpen(false);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AppLayout fullWidth>
        <div className="flex-1 flex items-center justify-center p-10">
          <div className="text-sm text-muted animate-pulse">Loading assessment workspace...</div>
        </div>
      </AppLayout>
    );
  }

  if (!session) {
    return (
      <AppLayout>
        <div className="card max-w-lg mx-auto text-center py-10 space-y-3">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Workspace Unavailable</h2>
          <p className="text-xs text-slate-500">{bannerError || 'Session could not be found.'}</p>
          <button type="button" onClick={() => navigate('/challenges')} className="btn-primary text-xs">
            Back to Challenges
          </button>
        </div>
      </AppLayout>
    );
  }

  const isReadOnly = session.status !== 'active' || session.phase === 'SUBMITTED' || session.phase === 'EXPIRED';
  const phaseMeta = phaseBadgeMeta(session.phase);
  const meter = liveMeter || session.token_meter;

  // Post-submit Scorecard View
  if (session.phase === 'SUBMITTED' && scorecard) {
    return (
      <AppLayout>
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('/challenges')}
              className="btn-secondary text-xs inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Challenges
            </button>
            <span className="badge-green">Assessment Submitted & Scored</span>
          </div>
          <ScorecardView scorecard={scorecard} />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout fullWidth>
      <div className="flex-1 flex flex-col min-h-0 h-[calc(100vh-3.5rem)]">
        {/* Workspace Sub-header */}
        <div className="px-4 py-2 border-b border-white/60 bg-white/70 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/challenges')}
              className="p-1.5 rounded-xl bg-white/80 hover:bg-white border border-slate-200/80 text-slate-500 hover:text-indigo-700 hover:shadow-sm transition-all"
              title="Back to Challenges"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-slate-900 truncate">
                  {challenge?.title || session.metadata?.challenge_title || 'Coding Session'}
                </h1>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                  {session.language}
                </span>
                <span className={phaseMeta.className}>{phaseMeta.label}</span>
              </div>
            </div>
            <PhaseStepper phase={session.phase} />
          </div>

          <div className="flex items-center gap-2.5">
            {/* Proctoring indicator */}
            <div
              className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-600 px-2.5 py-1 rounded-lg bg-white/80 border border-slate-200/80 shadow-sm"
              title="Tab switches, focus loss, and large pastes are logged for integrity review"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-600" />
              Proctored
            </div>

            {/* Countdown Timer */}
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-mono text-xs font-bold tabular-nums shadow-sm ${
                remainingSeconds <= 300
                  ? 'bg-red-50/90 border-red-200 text-red-700'
                  : 'bg-white/80 border-slate-200/80 text-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatDurationSeconds(remainingSeconds)}
            </div>

            {/* Save Button */}
            {!isReadOnly && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                title={lastSavedAt ? `Last saved ${formatTimeOnly(lastSavedAt)}` : 'Save code'}
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : dirty ? 'Save*' : 'Saved'}
              </button>
            )}

            {/* Optional Manual Bug Inject (for Phase 1 testing) */}
            {!isReadOnly && session.phase === 'CODING' && !session.injected_bug_id && (
              <button
                type="button"
                onClick={handleManualInjectBug}
                className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 text-amber-700 border-amber-200 bg-amber-50/70 hover:bg-amber-100/80"
                title="Manually trigger Phase 2 controlled bug injection"
              >
                <Bug className="w-3.5 h-3.5" />
                Inject Bug
              </button>
            )}

            {/* Submit Button */}
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="btn-success text-xs py-1.5 px-3.5 inline-flex items-center gap-1.5 font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                Submit & Score
              </button>
            )}
          </div>
        </div>

        {/* Notifications / Errors */}
        {(bannerError || bannerNotice) && (
          <div className="px-4 py-2 border-b border-slate-200/80 bg-white/70 backdrop-blur-md">
            {bannerError && (
              <div className="text-xs text-red-700 flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{bannerError}</span>
              </div>
            )}
            {bannerNotice && (
              <div className="text-xs text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{bannerNotice}</span>
              </div>
            )}
          </div>
        )}

        {/* 3-Column IDE Grid */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* LEFT COLUMN: Problem, Test Results, Revisions */}
          <div className="lg:col-span-3 border-r border-white/60 bg-white/55 backdrop-blur-xl flex flex-col min-h-0">
            <div className="flex border-b border-slate-200/70 bg-white/60">
              {(
                [
                  { id: 'problem', label: 'Problem', icon: FileCode2 },
                  { id: 'tests', label: `Tests (${executions.length})`, icon: FlaskConical },
                  { id: 'revisions', label: `History (${session.revisions.length})`, icon: History },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeftTab(tab.id)}
                    className={`flex-1 py-2.5 px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                      leftTab === tab.id
                        ? 'border-indigo-500 text-indigo-700 bg-white/80'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {leftTab === 'problem' && (
                <>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 mb-1.5">Specification</h2>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                      {challenge?.description || 'Solve the problem cleanly and pass all tests.'}
                    </p>
                  </div>

                  {challenge?.entry_function && (
                    <div className="bg-indigo-50/70 border border-indigo-200/70 rounded-xl p-2.5 text-xs">
                      <span className="text-slate-500">Entry Function: </span>
                      <code className="font-mono font-semibold text-indigo-700">{challenge.entry_function}</code>
                    </div>
                  )}

                  {challenge && challenge.test_cases.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Public Test Cases
                      </h3>
                      {challenge.test_cases.map((tc) => (
                        <div
                          key={tc.id}
                          className="bg-white/80 border border-slate-200/80 rounded-xl p-2.5 text-[11px] font-mono space-y-1 shadow-sm"
                        >
                          <div className="text-indigo-600 font-semibold">{tc.name}</div>
                          <div className="text-slate-500">
                            In: <span className="text-slate-800">{JSON.stringify(tc.input_data)}</span>
                          </div>
                          <div className="text-slate-500">
                            Out:{' '}
                            <span className="text-emerald-700 font-medium">{JSON.stringify(tc.expected_output)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/70">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Candidate Scratchpad Notes
                    </label>
                    <textarea
                      rows={4}
                      disabled={isReadOnly}
                      value={notes}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="Jot down edge cases, complexity notes, or bug observations (autosaved)..."
                      className="input text-xs resize-none"
                    />
                  </div>
                </>
              )}

              {leftTab === 'tests' && (
                <div className="space-y-3">
                  {executions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500">
                      No test runs yet. Click <strong>Run Public Tests</strong> below the editor.
                    </div>
                  ) : (
                    [...executions].reverse().map((run) => (
                      <div
                        key={run.id}
                        className="bg-white/80 border border-slate-200/80 rounded-xl p-3 space-y-2 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase font-mono text-indigo-600">
                            {run.run_type} run
                          </span>
                          <span
                            className={
                              run.passed_count === run.total_count && run.total_count > 0
                                ? 'badge-green'
                                : 'badge-red'
                            }
                          >
                            {run.passed_count}/{run.total_count} passed · {run.duration_ms}ms
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {run.test_results.map((tr, i) => (
                            <div
                              key={i}
                              className={`p-2 rounded-lg border text-[11px] font-mono ${
                                tr.passed
                                  ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800'
                                  : 'bg-red-50/70 border-red-200/80 text-red-800'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-semibold truncate">{tr.test_name}</span>
                                <span>{tr.passed ? 'PASS' : 'FAIL'}</span>
                              </div>
                              {!tr.passed && (
                                <div className="mt-1 text-[10px] text-slate-600 space-y-0.5">
                                  {tr.error && <div className="text-red-600">Err: {tr.error}</div>}
                                  {tr.expected_output !== null && tr.expected_output !== undefined && (
                                    <div>Exp: {JSON.stringify(tr.expected_output)}</div>
                                  )}
                                  {tr.actual_output !== null && tr.actual_output !== undefined && (
                                    <div>Got: {JSON.stringify(tr.actual_output)}</div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {(run.stdout || run.stderr) && (
                          <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 text-[10px] font-mono space-y-1 max-h-32 overflow-y-auto">
                            {run.stdout && <div className="text-slate-700 whitespace-pre-wrap">{run.stdout}</div>}
                            {run.stderr && <div className="text-red-600 whitespace-pre-wrap">{run.stderr}</div>}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {leftTab === 'revisions' && (
                <div className="space-y-2.5">
                  {session.revisions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500">
                      No AI revisions yet. Prompts and code snapshots appear here.
                    </div>
                  ) : (
                    [...session.revisions].reverse().map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white/80 border border-slate-200/80 rounded-xl p-3 space-y-2 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">
                            Revision #{rev.revision_number}
                          </span>
                          <span className="badge-blue text-[10px]">{rev.phase}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2">{rev.prompt_text}</p>
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                          <span>
                            {rev.prompt_tokens + rev.completion_tokens} tok (-{rev.saved_tokens} saved)
                          </span>
                          {!isReadOnly && rev.code_snapshot && (
                            <button
                              type="button"
                              onClick={() => {
                                setCode(rev.code_snapshot);
                                setDirty(true);
                              }}
                              className="text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restore
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* CENTER COLUMN: Bug Banner + Monaco Editor + Execution Bar */}
          <div className="lg:col-span-5 border-r border-white/60 flex flex-col min-h-0 bg-white/80">
            {(session.phase === 'BUG_INJECTED' || session.phase === 'DEBUGGING') && (
              <div className="px-4 py-2.5 bg-red-50/90 border-b border-red-200 flex items-start gap-2.5">
                <Bug className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold text-red-700">
                    Phase 2 · Regression Bug Active
                  </div>
                  <div className="text-red-600 mt-0.5">
                    {session.bug_description ||
                      'A controlled bug was injected into your code. Diagnose it and pass the Debug Suite.'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0">
              <Editor
                height="100%"
                language={monacoLanguage(session.language)}
                theme="light"
                value={code}
                onChange={(val) => {
                  setCode(val ?? '');
                  setDirty(true);
                }}
                onMount={(editor) => {
                  editor.onDidPaste((e) => {
                    if (!sessionId || isReadOnly) return;
                    const rangeLen =
                      (e.range.endLineNumber - e.range.startLineNumber) * 40 +
                      (e.range.endColumn - e.range.startColumn);
                    if (rangeLen > 120) {
                      api
                        .logIntegrityEvent(sessionId, {
                          event_type: 'paste_detected',
                          severity: 'warning',
                          metadata: { approx_chars: rangeLen },
                        })
                        .catch(() => {});
                    }
                  });
                }}
                options={{
                  readOnly: isReadOnly,
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 13,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  padding: { top: 14, bottom: 14 },
                  smoothScrolling: true,
                  tabSize: 4,
                  automaticLayout: true,
                }}
              />
            </div>

            {/* Execution Action Bar */}
            <div className="px-3.5 py-2.5 border-t border-slate-200/80 bg-white/70 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={runningTests || isReadOnly}
                  onClick={() => handleRunTests('public')}
                  className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  {runningTests ? 'Running...' : 'Run Public Tests'}
                </button>
                <button
                  type="button"
                  disabled={runningTests || isReadOnly}
                  onClick={() => handleRunTests('submit')}
                  className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Run All Tests
                </button>
                <button
                  type="button"
                  disabled={runningTests || isReadOnly}
                  onClick={() => handleRunTests('debug')}
                  className={`text-xs py-1.5 px-3 inline-flex items-center gap-1.5 rounded-xl font-semibold border transition-all duration-200 ${
                    session.phase === 'BUG_INJECTED' || session.phase === 'DEBUGGING'
                      ? 'bg-amber-100/90 hover:bg-amber-200/80 text-amber-800 border-amber-300 shadow-sm hover:-translate-y-0.5'
                      : 'btn-secondary'
                  }`}
                >
                  <Bug className="w-3.5 h-3.5" />
                  Run Debug Suite
                </button>
              </div>

              {session.phase === 'CODING' && !isReadOnly && (
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoInjectOnPass}
                    onChange={(e) => setAutoInjectOnPass(e.target.checked)}
                    className="rounded border-slate-300 bg-white text-indigo-600"
                  />
                  Auto-inject bug on pass
                </label>
              )}
            </div>

            {/* Latest Output Summary Strip */}
            {latestRun && (
              <div className="px-3.5 py-2 border-t border-slate-200/70 bg-slate-50/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {latestRun.passed_count === latestRun.total_count && latestRun.total_count > 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600" />
                  )}
                  <span className="font-semibold text-slate-800">
                    Last {latestRun.run_type} run: {latestRun.passed_count}/{latestRun.total_count} passed
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">({latestRun.duration_ms}ms)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLeftTab('tests')}
                  className="text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  Inspect details
                </button>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Live Token Meter + AI Pair Programmer */}
          <div className="lg:col-span-4 flex flex-col min-h-0">
            <TokenMeterPanel
              meter={meter}
              wsConnected={wsConnected}
              compressionSuggestion={compressionSuggestion}
            />
            <AiAssistantPanel
              revisions={session.revisions}
              phase={session.phase}
              defaultProvider={health?.default_ai_provider || 'mock'}
              lastErrorSnippet={lastErrorSnippet}
              sending={sendingPrompt}
              disabled={isReadOnly}
              onSendPrompt={handleSendPrompt}
              onApplyCode={(newCode) => {
                setCode(newCode);
                setDirty(true);
              }}
            />
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
          <div className="card bg-white/90 backdrop-blur-2xl border-white/80 shadow-glass-lg max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-slate-900">Submit Final Assessment?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Submitting finalizes your workspace, locks your code and prompt history, and generates your
              explainable 100-point rubric scorecard.
            </p>
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Current Phase:</span>
                <span className="font-mono font-semibold text-slate-800">{session.phase}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">AI Prompt Turns:</span>
                <span className="font-mono font-semibold text-slate-800">{session.revisions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Test Executions:</span>
                <span className="font-mono font-semibold text-slate-800">{executions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tokens Used / Budget:</span>
                <span className="font-mono font-semibold text-slate-800">
                  {meter.tokens_used} / {meter.token_budget}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmSubmitOpen(false)}
                className="btn-secondary text-xs"
              >
                Keep Working
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitAssessment}
                className="btn-success text-xs font-semibold"
              >
                {submitting ? 'Scoring Assessment...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
