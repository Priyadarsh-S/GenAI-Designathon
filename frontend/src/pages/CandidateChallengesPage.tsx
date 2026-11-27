import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Code2,
  Cpu,
  FlaskConical,
  History,
  Play,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { api, ApiError } from '@/lib/api';
import {
  difficultyBadgeClass,
  formatDateTime,
  formatNumber,
  getRecentSessions,
  saveRecentSession,
} from '@/lib/format';
import type { Challenge } from '@/types/api';

export function CandidateChallengesPage() {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [selectedLangs, setSelectedLangs] = useState<Record<string, string>>({});
  const [startingId, setStartingId] = useState<string | null>(null);
  const [previewChallenge, setPreviewChallenge] = useState<Challenge | null>(null);

  const recentSessions = useMemo(() => getRecentSessions(), []);

  useEffect(() => {
    setLoading(true);
    api
      .listChallenges()
      .then((data) => {
        setChallenges(data);
        const defaults: Record<string, string> = {};
        data.forEach((c) => {
          defaults[c.id] = c.supported_languages[0] || 'python';
        });
        setSelectedLangs(defaults);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load challenges.');
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return challenges.filter((c) => {
      const matchesDiff = difficultyFilter === 'all' || c.difficulty.toLowerCase() === difficultyFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q);
      return matchesDiff && matchesQuery;
    });
  }, [challenges, difficultyFilter, search]);

  const handleStart = async (challenge: Challenge) => {
    const lang = selectedLangs[challenge.id] || challenge.supported_languages[0] || 'python';
    setStartingId(challenge.id);
    setError(null);
    try {
      const session = await api.startSession(challenge.id, lang);
      saveRecentSession(session.id, challenge.title, lang);
      navigate(`/session/${session.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to start assessment session.');
    } finally {
      setStartingId(null);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Hero Header */}
        <div className="card bg-gradient-to-r from-white/80 via-white/70 to-emerald-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/80 px-3 py-1 rounded-full mb-2 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              Candidate Assessment Lobby
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Coding Challenges
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
              Select a challenge and language to enter the timed IDE workspace. You will be evaluated on
              solution correctness, prompt engineering efficiency, token budget discipline, and regression debugging.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search challenges..."
                className="input pl-9"
              />
            </div>

            <div className="flex items-center bg-white/70 backdrop-blur-md border border-slate-200/80 rounded-xl p-0.5 shadow-sm">
              {['all', 'easy', 'medium', 'hard'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all duration-200 ${
                    difficultyFilter === d
                      ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-indigo-700 hover:bg-white/80'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Candidate Overview KPI Cards */}
        {!loading && challenges.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Code2 className="w-3.5 h-3.5 text-indigo-500" />
                Available Challenges
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
                {challenges.length}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Terminal className="w-3.5 h-3.5 text-emerald-500" />
                Languages Supported
              </div>
              <div className="text-2xl font-display font-bold text-emerald-600 tabular-nums mt-1">
                {new Set(challenges.flatMap((c) => c.supported_languages)).size}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Cpu className="w-3.5 h-3.5 text-violet-500" />
                Avg Token Budget
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
                {formatNumber(
                  Math.round(challenges.reduce((acc, c) => acc + c.token_budget, 0) / challenges.length),
                )}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <History className="w-3.5 h-3.5 text-amber-500" />
                Recent Sessions
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
                {recentSessions.length}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Recent Sessions Quick Resume */}
        {recentSessions.length > 0 && (
          <div className="card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              <History className="w-3.5 h-3.5 text-indigo-500" />
              Recent Workspace Sessions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recentSessions.slice(0, 3).map((rs) => (
                <button
                  key={rs.id}
                  type="button"
                  onClick={() => navigate(`/session/${rs.id}`)}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/70 hover:bg-white border border-slate-200/70 hover:border-indigo-300 hover:shadow-md hover:-translate-y-0.5 text-left transition-all duration-200 group"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{rs.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      <span className="font-mono text-indigo-600 font-medium">{rs.language}</span> · {formatDateTime(rs.updatedAt)}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Challenge Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card h-64 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-12">
            <Code2 className="w-10 h-10 text-slate-400 mx-auto mb-3 opacity-60" />
            <h3 className="text-base font-semibold text-slate-800">No matching challenges found</h3>
            <p className="text-xs text-slate-500 mt-1">Try adjusting your search or difficulty filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((challenge) => {
              const chosenLang =
                selectedLangs[challenge.id] || challenge.supported_languages[0] || 'python';
              const isStarting = startingId === challenge.id;

              return (
                <div
                  key={challenge.id}
                  className="card-hover flex flex-col justify-between hover:border-indigo-300/80"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`${difficultyBadgeClass(challenge.difficulty)} capitalize`}>
                            {challenge.difficulty}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">{challenge.slug}</span>
                        </div>
                        <h2 className="text-lg font-bold text-slate-900">{challenge.title}</h2>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewChallenge(challenge)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700 underline underline-offset-2 shrink-0 transition-colors"
                      >
                        Specs & Tests
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 mt-2">
                      {challenge.description}
                    </p>

                    <div className="grid grid-cols-3 gap-2.5 mt-4">
                      <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl px-3 py-2">
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="w-3 h-3 text-indigo-500" />
                          Time Limit
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                          {challenge.time_limit_minutes} min
                        </div>
                      </div>
                      <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl px-3 py-2">
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Cpu className="w-3 h-3 text-emerald-500" />
                          Token Budget
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                          {formatNumber(challenge.token_budget)}
                        </div>
                      </div>
                      <div className="bg-amber-50/50 border border-amber-100 rounded-xl px-3 py-2">
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <FlaskConical className="w-3 h-3 text-amber-500" />
                          Public Tests
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                          {challenge.test_cases.length} cases
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs text-slate-500">Language:</span>
                      <select
                        value={chosenLang}
                        onChange={(e) =>
                          setSelectedLangs((prev) => ({ ...prev, [challenge.id]: e.target.value }))
                        }
                        className="bg-white/80 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 focus:border-indigo-300"
                      >
                        {challenge.supported_languages.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={isStarting}
                      onClick={() => handleStart(challenge)}
                      className="btn-primary flex items-center gap-1.5 text-xs py-2 px-4"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {isStarting ? 'Provisioning Sandbox...' : 'Start Assessment'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Challenge Specs Modal */}
      {previewChallenge && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
          <div className="card bg-white/90 backdrop-blur-2xl border-white/80 shadow-glass-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className={`${difficultyBadgeClass(previewChallenge.difficulty)} capitalize mb-1.5`}>
                  {previewChallenge.difficulty}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{previewChallenge.title}</h2>
                <p className="text-xs font-mono text-indigo-600 mt-0.5">
                  Entry function: {previewChallenge.entry_function}(...)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewChallenge(null)}
                className="btn-secondary text-xs py-1 px-2.5"
              >
                Close
              </button>
            </div>

            <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {previewChallenge.description}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Public Test Cases ({previewChallenge.test_cases.length})
              </h3>
              <div className="space-y-2">
                {previewChallenge.test_cases.map((tc) => (
                  <div key={tc.id} className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 text-xs">
                    <div className="font-mono font-semibold text-indigo-600 mb-1.5">{tc.name}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                      <div className="bg-white p-2 rounded-lg border border-slate-200/70 overflow-x-auto">
                        <span className="text-slate-500 block mb-0.5">Input:</span>
                        <span className="text-slate-800">{JSON.stringify(tc.input_data)}</span>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-200/70 overflow-x-auto">
                        <span className="text-slate-500 block mb-0.5">Expected:</span>
                        <span className="text-emerald-700 font-medium">{JSON.stringify(tc.expected_output)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setPreviewChallenge(null)}
                className="btn-secondary text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewChallenge;
                  setPreviewChallenge(null);
                  handleStart(target);
                }}
                className="btn-primary text-xs flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                Launch Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
