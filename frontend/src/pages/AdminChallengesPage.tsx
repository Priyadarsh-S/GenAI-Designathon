import React, { useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Code2,
  Edit3,
  Eye,
  EyeOff,
  FlaskConical,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError } from '@/lib/api';
import { difficultyBadgeClass, formatDateTime, formatNumber } from '@/lib/format';
import type { Challenge, ChallengeCreatePayload } from '@/types/api';

const ALL_LANGUAGES = ['python', 'javascript', 'java', 'cpp', 'go'];

interface DraftTestCase {
  name: string;
  visibility: 'public' | 'hidden' | 'debug';
  inputJson: string;
  expectedJson: string;
}

export function AdminChallengesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Edit state
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDiff, setEditDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [editTime, setEditTime] = useState(45);
  const [editBudget, setEditBudget] = useState(12000);
  const [editPublished, setEditPublished] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Create state
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [entryFunction, setEntryFunction] = useState('solve');
  const [timeLimit, setTimeLimit] = useState(45);
  const [tokenBudget, setTokenBudget] = useState(12000);
  const [languages, setLanguages] = useState<string[]>(['python']);
  const [starterPython, setStarterPython] = useState('def solve(nums: list[int]) -> int:\n    # TODO\n    return 0\n');
  const [referencePython, setReferencePython] = useState('def solve(nums: list[int]) -> int:\n    return sum(nums)\n');
  const [testCases, setTestCases] = useState<DraftTestCase[]>([
    {
      name: 'basic_case',
      visibility: 'public',
      inputJson: '{"args": [[1, 2, 3]]}',
      expectedJson: '{"value": 6}',
    },
    {
      name: 'empty_case',
      visibility: 'hidden',
      inputJson: '{"args": [[]]}',
      expectedJson: '{"value": 0}',
    },
  ]);
  const [includeBugTemplate, setIncludeBugTemplate] = useState(true);
  const [bugTitle, setBugTitle] = useState('Off-by-one Logic Error');
  const [bugDescription, setBugDescription] = useState('Boundary condition fails on edge case.');
  const [bugTarget, setBugTarget] = useState('return sum(nums)');
  const [bugReplacement, setBugReplacement] = useState('return sum(nums[:-1]) if nums else 0');
  const [bugHint, setBugHint] = useState('Verify all elements including the final item are processed.');
  const [creating, setCreating] = useState(false);

  const loadChallenges = async () => {
    setLoading(true);
    try {
      const data = await api.adminListChallenges();
      setChallenges(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load challenges.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChallenges();
  }, []);

  const handleTogglePublish = async (ch: Challenge) => {
    if (!isAdmin) return;
    setError(null);
    try {
      const updated = await api.adminUpdateChallenge(ch.id, { is_published: !ch.is_published });
      setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update publish status.');
    }
  };

  const openEdit = (ch: Challenge) => {
    setEditingChallenge(ch);
    setEditTitle(ch.title);
    setEditDesc(ch.description);
    setEditDiff((ch.difficulty as 'easy' | 'medium' | 'hard') || 'medium');
    setEditTime(ch.time_limit_minutes);
    setEditBudget(ch.token_budget);
    setEditPublished(ch.is_published);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChallenge) return;
    setSavingEdit(true);
    setError(null);
    try {
      const updated = await api.adminUpdateChallenge(editingChallenge.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        difficulty: editDiff,
        time_limit_minutes: editTime,
        token_budget: editBudget,
        is_published: editPublished,
      });
      setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setEditingChallenge(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update challenge.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);

    try {
      const parsedTests = testCases.map((tc, idx) => ({
        name: tc.name.trim() || `test_${idx + 1}`,
        visibility: tc.visibility,
        input_data: JSON.parse(tc.inputJson || '{}'),
        expected_output: JSON.parse(tc.expectedJson || '{}'),
        weight: 1.0,
        timeout_seconds: 3,
        order_index: idx,
      }));

      const starterCode: Record<string, string> = {};
      const referenceCode: Record<string, string> = {};
      languages.forEach((lang) => {
        if (lang === 'python') {
          starterCode.python = starterPython;
          referenceCode.python = referencePython;
        } else {
          starterCode[lang] = `// Implement ${entryFunction} in ${lang}`;
          referenceCode[lang] = '';
        }
      });

      const payload: ChallengeCreatePayload = {
        slug: slug.trim().toLowerCase().replace(/\s+/g, '-'),
        title: title.trim(),
        description: description.trim(),
        difficulty,
        supported_languages: languages.length > 0 ? languages : ['python'],
        starter_code: starterCode,
        reference_solution: referenceCode,
        entry_function: entryFunction.trim() || 'solve',
        time_limit_minutes: timeLimit,
        token_budget: tokenBudget,
        system_instruction:
          'You are a concise coding assistant. Return clean code in a single fenced block plus a 1-2 line explanation.',
        is_published: true,
        test_cases: parsedTests,
        bug_templates: includeBugTemplate
          ? [
              {
                language: 'python',
                title: bugTitle.trim(),
                description: bugDescription.trim(),
                bug_type: 'logic_regression',
                target_pattern: bugTarget,
                replacement_code: bugReplacement,
                fallback_buggy_code: '',
                expected_behavior_hint: bugHint,
                debug_test_cases: [],
              },
            ]
          : [],
        rubric: {
          prompt_quality_max: 40,
          prompt_improvement_max: 10,
          test_cases_max: 30,
          debug_test_cases_max: 20,
          criteria: [],
        },
      };

      const created = await api.adminCreateChallenge(payload);
      setChallenges((prev) => [created, ...prev]);
      setCreateOpen(false);
      setSlug('');
      setTitle('');
      setDescription('');
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? 'Invalid JSON in test case input_data or expected_output.'
          : err instanceof ApiError
            ? err.message
            : 'Failed to create challenge.',
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="card bg-gradient-to-r from-white/80 via-white/70 to-violet-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 bg-violet-50/90 border border-violet-200/80 px-3 py-1 rounded-full mb-2 shadow-sm">
              <Settings2 className="w-3.5 h-3.5 text-violet-600" />
              Challenge Authoring Console
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight">
              Assessment Challenges
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Manage published and draft coding challenges, hidden test suites, bug injection templates, and token budgets.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="btn-primary text-xs inline-flex items-center gap-1.5 self-start sm:self-center shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Challenge
            </button>
          )}
        </div>

        {/* Admin Summary KPI Cards */}
        {!loading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Code2 className="w-3.5 h-3.5 text-violet-500" />
                Total Challenges
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
                {challenges.length}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Published Live
              </div>
              <div className="text-2xl font-display font-bold text-emerald-600 tabular-nums mt-1">
                {challenges.filter((c) => c.is_published).length}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <FlaskConical className="w-3.5 h-3.5 text-indigo-500" />
                Total Test Cases
              </div>
              <div className="text-2xl font-display font-bold text-slate-900 tabular-nums mt-1">
                {challenges.reduce((acc, c) => acc + c.test_cases.length, 0)}
              </div>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                <Bug className="w-3.5 h-3.5 text-amber-500" />
                Bug Templates
              </div>
              <div className="text-2xl font-display font-bold text-amber-600 tabular-nums mt-1">
                {challenges.reduce((acc, c) => acc + c.bug_templates.length, 0)}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50/90 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Challenges Table */}
        <div className="card p-0 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500 animate-pulse">Loading challenges...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-white/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Challenge</th>
                    <th className="px-4 py-3">Difficulty</th>
                    <th className="px-4 py-3">Languages</th>
                    <th className="px-4 py-3 text-right">Time / Budget</th>
                    <th className="px-4 py-3 text-right">Tests / Bugs</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 text-xs">
                  {challenges.map((ch) => {
                    const publicCount = ch.test_cases.filter((t) => t.visibility === 'public').length;
                    const hiddenCount = ch.test_cases.filter((t) => t.visibility !== 'public').length;
                    return (
                      <tr key={ch.id} className="hover:bg-indigo-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{ch.title}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {ch.slug} · fn: {ch.entry_function}()
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`${difficultyBadgeClass(ch.difficulty)} capitalize`}>
                            {ch.difficulty}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {ch.supported_languages.map((l) => (
                              <span
                                key={l}
                                className="px-1.5 py-0.5 rounded-md bg-white/80 border border-slate-200 text-[10px] font-mono text-slate-700"
                              >
                                {l}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="text-slate-800 font-semibold">{ch.time_limit_minutes}m</div>
                          <div className="text-[11px] text-slate-500">{formatNumber(ch.token_budget)} tok</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="text-slate-800">
                            {publicCount} pub / {hiddenCount} hid
                          </div>
                          <div className="text-[11px] text-amber-600 font-medium">
                            {ch.bug_templates.length} bug tpl
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {ch.is_published ? (
                            <span className="badge-green text-[10px]">Published</span>
                          ) : (
                            <span className="badge-yellow text-[10px]">Draft</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedChallenge(ch)}
                              className="p-1.5 rounded-lg bg-white/80 hover:bg-indigo-50 border border-slate-200/80 text-slate-600 hover:text-indigo-700 transition-colors"
                              title="Inspect full challenge details"
                            >
                              <Code2 className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(ch)}
                                  className="p-1.5 rounded-lg bg-white/80 hover:bg-indigo-50 border border-slate-200/80 text-slate-600 hover:text-indigo-700 transition-colors"
                                  title="Edit challenge"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePublish(ch)}
                                  className="p-1.5 rounded-lg bg-white/80 hover:bg-slate-100 border border-slate-200/80 text-slate-600 transition-colors"
                                  title={ch.is_published ? 'Unpublish' : 'Publish'}
                                >
                                  {ch.is_published ? (
                                    <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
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

      {/* Inspect Full Challenge Modal */}
      {selectedChallenge && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
          <div className="card bg-white/90 backdrop-blur-2xl border-white/80 shadow-glass-lg max-w-3xl w-full max-h-[88vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`${difficultyBadgeClass(selectedChallenge.difficulty)} capitalize`}>
                    {selectedChallenge.difficulty}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    Created {formatDateTime(selectedChallenge.created_at)}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedChallenge.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedChallenge(null)}
                className="btn-secondary text-xs py-1 px-3"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-slate-700 bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 whitespace-pre-wrap">
              {selectedChallenge.description}
            </p>

            {/* All Test Cases (Public + Hidden) */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <FlaskConical className="w-3.5 h-3.5 text-indigo-500" />
                Full Test Suite ({selectedChallenge.test_cases.length})
              </div>
              <div className="space-y-2">
                {selectedChallenge.test_cases.map((tc) => (
                  <div
                    key={tc.id}
                    className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3 text-xs font-mono space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-900 font-semibold">{tc.name}</span>
                      <span className={tc.visibility === 'public' ? 'badge-green' : 'badge-purple'}>
                        {tc.visibility}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">In: {JSON.stringify(tc.input_data)}</div>
                    <div className="text-[11px] text-emerald-700 font-medium">
                      Out: {JSON.stringify(tc.expected_output)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bug Templates */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Bug className="w-3.5 h-3.5 text-rose-500" />
                Controlled Bug Templates ({selectedChallenge.bug_templates.length})
              </div>
              {selectedChallenge.bug_templates.map((bt) => (
                <div
                  key={bt.id}
                  className="bg-red-50/60 border border-red-200/80 rounded-xl p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-red-700">{bt.title}</span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {bt.language} · {bt.bug_type}
                    </span>
                  </div>
                  <p className="text-slate-700">{bt.description}</p>
                  {bt.expected_behavior_hint && (
                    <p className="text-[11px] text-indigo-600">Hint: {bt.expected_behavior_hint}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingChallenge && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="card bg-white/90 backdrop-blur-2xl border-white/80 shadow-glass-lg max-w-lg w-full space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Edit Challenge</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={4}
                required
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="input resize-none text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                <select
                  value={editDiff}
                  onChange={(e) => setEditDiff(e.target.value as 'easy' | 'medium' | 'hard')}
                  className="input text-xs"
                >
                  <option value="easy">easy</option>
                  <option value="medium">medium</option>
                  <option value="hard">hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time (min)</label>
                <input
                  type="number"
                  min={5}
                  value={editTime}
                  onChange={(e) => setEditTime(Number(e.target.value))}
                  className="input font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Token Budget</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={editBudget}
                  onChange={(e) => setEditBudget(Number(e.target.value))}
                  className="input font-mono text-xs"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editPublished}
                onChange={(e) => setEditPublished(e.target.checked)}
                className="rounded border-slate-300 bg-white text-indigo-600"
              />
              Published to candidates
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setEditingChallenge(null)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className="btn-primary text-xs">
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Challenge Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateChallenge}
            className="card bg-white/90 backdrop-blur-2xl border-white/80 shadow-glass-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create New Assessment Challenge</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn-secondary text-xs py-1 px-2.5"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Challenge Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Distributed Task Scheduler"
                  className="input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="distributed-task-scheduler"
                  className="input font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Problem Description</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe inputs, outputs, constraints, and edge cases..."
                className="input resize-none text-xs"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                  className="input text-xs"
                >
                  <option value="easy">easy</option>
                  <option value="medium">medium</option>
                  <option value="hard">hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Entry Function</label>
                <input
                  type="text"
                  required
                  value={entryFunction}
                  onChange={(e) => setEntryFunction(e.target.value)}
                  className="input font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Time (min)</label>
                <input
                  type="number"
                  min={5}
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Number(e.target.value))}
                  className="input font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Token Budget</label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={tokenBudget}
                  onChange={(e) => setTokenBudget(Number(e.target.value))}
                  className="input font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Supported Languages
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_LANGUAGES.map((lang) => {
                  const checked = languages.includes(lang);
                  return (
                    <label
                      key={lang}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                        checked
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-semibold'
                          : 'bg-white/80 border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setLanguages((prev) =>
                            prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang],
                          )
                        }
                        className="hidden"
                      />
                      {lang}
                    </label>
                  );
                })}
              </div>
            </div>

            {languages.includes('python') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Starter Code (Python)
                  </label>
                  <textarea
                    rows={4}
                    value={starterPython}
                    onChange={(e) => setStarterPython(e.target.value)}
                    className="input font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference Solution (Python)
                  </label>
                  <textarea
                    rows={4}
                    value={referencePython}
                    onChange={(e) => setReferencePython(e.target.value)}
                    className="input font-mono text-[11px]"
                  />
                </div>
              </div>
            )}

            {/* Test Cases */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Test Cases</span>
                <button
                  type="button"
                  onClick={() =>
                    setTestCases((prev) => [
                      ...prev,
                      {
                        name: `case_${prev.length + 1}`,
                        visibility: 'public',
                        inputJson: '{"args": []}',
                        expectedJson: '{"value": null}',
                      },
                    ])
                  }
                  className="text-xs font-medium text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Test Case
                </button>
              </div>
              <div className="space-y-2">
                {testCases.map((tc, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5"
                  >
                    <input
                      type="text"
                      value={tc.name}
                      onChange={(e) =>
                        setTestCases((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                        )
                      }
                      placeholder="name"
                      className="input sm:col-span-3 text-xs font-mono"
                    />
                    <select
                      value={tc.visibility}
                      onChange={(e) =>
                        setTestCases((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, visibility: e.target.value as 'public' | 'hidden' | 'debug' }
                              : item,
                          ),
                        )
                      }
                      className="input sm:col-span-2 text-xs"
                    >
                      <option value="public">public</option>
                      <option value="hidden">hidden</option>
                      <option value="debug">debug</option>
                    </select>
                    <input
                      type="text"
                      value={tc.inputJson}
                      onChange={(e) =>
                        setTestCases((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, inputJson: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder='{"args": [...]}'
                      className="input sm:col-span-3 text-[11px] font-mono"
                    />
                    <input
                      type="text"
                      value={tc.expectedJson}
                      onChange={(e) =>
                        setTestCases((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, expectedJson: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder='{"value": ...}'
                      className="input sm:col-span-3 text-[11px] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setTestCases((prev) => prev.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 p-1.5 text-slate-400 hover:text-red-600 justify-self-end"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Bug Template */}
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBugTemplate}
                  onChange={(e) => setIncludeBugTemplate(e.target.checked)}
                  className="rounded border-slate-300 bg-white text-indigo-600"
                />
                Include Controlled Bug Injection Template
              </label>
              {includeBugTemplate && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={bugTitle}
                    onChange={(e) => setBugTitle(e.target.value)}
                    placeholder="Bug Title"
                    className="input text-xs"
                  />
                  <input
                    type="text"
                    value={bugHint}
                    onChange={(e) => setBugHint(e.target.value)}
                    placeholder="Expected behavior hint"
                    className="input text-xs"
                  />
                  <input
                    type="text"
                    value={bugTarget}
                    onChange={(e) => setBugTarget(e.target.value)}
                    placeholder="Target pattern in code"
                    className="input font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    value={bugReplacement}
                    onChange={(e) => setBugReplacement(e.target.value)}
                    placeholder="Buggy replacement code"
                    className="input font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    value={bugDescription}
                    onChange={(e) => setBugDescription(e.target.value)}
                    placeholder="Description shown when bug triggers"
                    className="input text-xs sm:col-span-2"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={creating} className="btn-primary text-xs inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {creating ? 'Creating...' : 'Create Challenge'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}
