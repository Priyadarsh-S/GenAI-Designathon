import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bug,
  CheckCircle2,
  Cpu,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import type { UserRole } from '@/types/api';

export function AuthPage() {
  const { login, register, loginDemo, health } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('candidate');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectForRole = (r: UserRole) => {
    if (r === 'candidate') navigate('/challenges');
    else if (r === 'evaluator') navigate('/evaluator');
    else navigate('/admin/challenges');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register({ email: email.trim(), full_name: fullName.trim(), password, role });
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginDemo(demoRole);
      redirectForRole(user.role);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to issue demo token.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef2ff] via-[#f5f3ff] to-[#ecfeff] text-slate-700 flex flex-col lg:flex-row relative overflow-hidden">
      {/* Ambient pastel orbs for glassmorphism */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full bg-indigo-300/30 blur-3xl" />
        <div className="absolute top-1/2 left-1/3 w-96 h-96 rounded-full bg-violet-300/25 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-cyan-300/25 blur-3xl" />
      </div>

      {/* Left Enterprise Overview Column */}
      <div className="relative z-10 lg:w-[52%] bg-white/40 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-white/60 p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight">AetherEval</span>
              <span className="ml-2 text-[11px] font-mono uppercase px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-200/80">
                Enterprise Assessment
              </span>
            </div>
          </div>

          <h1 className="text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-tight max-w-xl">
            Evaluate how engineers build, debug, and optimize with AI.
          </h1>
          <p className="text-slate-600 mt-4 text-sm lg:text-base max-w-xl leading-relaxed">
            Measure real-world problem solving beyond syntax: prompt clarity, token budget discipline,
            controlled regression debugging, and automated rubric scoring with full auditability.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-10 max-w-2xl">
            <div className="card-hover p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1.5">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                Live Token Optimizer
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Real-time WebSocket telemetry tracks prompt vs. completion tokens, diff-based context savings, and budget thresholds.
              </p>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1.5">
                <Bug className="w-4 h-4 text-rose-500" />
                Controlled Bug Injection
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Automatically injects realistic boundary and logic regressions once initial tests pass to assess debugging skill.
              </p>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Explainable 100-pt Rubrics
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Transparent breakdown across Prompt Quality, Iterative Refinement, Public/Hidden Tests, and Debug Verification.
              </p>
            </div>
            <div className="card-hover p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1.5">
                <BarChart3 className="w-4 h-4 text-amber-500" />
                Cost & Integrity Telemetry
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Compare candidates by score-per-1K tokens, review proctoring logs, and export executive Excel scorecards.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Sandboxed Multi-Language Execution</span>
          </div>
          {health ? (
            <div className="flex items-center gap-2 font-mono text-[11px] bg-white/70 px-3 py-1 rounded-full border border-slate-200/80">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>API Online · {health.sandbox_mode} · AI: {health.default_ai_provider}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-mono text-[11px] text-amber-600">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>Checking backend connection...</span>
            </div>
          )}
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="relative z-10 lg:w-[48%] flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="card bg-white/75 backdrop-blur-2xl border-white/80 shadow-glass-lg p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login' ? 'Sign in to workspace' : 'Create account'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'login'
                    ? 'Access your coding assessments, reviews, or admin console'
                    : 'Register as a candidate, evaluator, or challenge admin'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100/80 border border-slate-200/70 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                  mode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                  mode === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50/90 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jane Doe"
                      className="input pl-9"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="candidate@hirepro-demo.local"
                    className="input pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input pl-9"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Account Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="input"
                  >
                    <option value="candidate">Candidate (Take Assessments)</option>
                    <option value="evaluator">Evaluator (Review & Analytics)</option>
                    <option value="admin">Admin (Challenge Authoring)</option>
                  </select>
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full flex items-center justify-center gap-2 py-2.5">
                {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Demo Portal */}
            <div className="mt-6 pt-5 border-t border-slate-200/80">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Instant Demo Access
                </span>
                <span className="text-[11px] text-slate-500 font-mono">demo1234</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('candidate')}
                  className="btn-secondary text-xs py-2 px-2 flex flex-col items-center gap-1 hover:border-emerald-300 hover:bg-emerald-50/60"
                >
                  <span className="text-emerald-600 font-semibold">Candidate</span>
                  <span className="text-[10px] text-slate-500">Solve & Debug</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('evaluator')}
                  className="btn-secondary text-xs py-2 px-2 flex flex-col items-center gap-1 hover:border-indigo-300 hover:bg-indigo-50/60"
                >
                  <span className="text-indigo-600 font-semibold">Evaluator</span>
                  <span className="text-[10px] text-slate-500">Score & Audit</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin('admin')}
                  className="btn-secondary text-xs py-2 px-2 flex flex-col items-center gap-1 hover:border-violet-300 hover:bg-violet-50/60"
                >
                  <span className="text-violet-600 font-semibold">Admin</span>
                  <span className="text-[10px] text-slate-500">Author Suite</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
