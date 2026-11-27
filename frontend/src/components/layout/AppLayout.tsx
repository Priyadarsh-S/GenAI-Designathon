import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardCheck,
  Code2,
  Cpu,
  LogOut,
  RefreshCw,
  Settings2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/types/api';

interface AppLayoutProps {
  children: React.ReactNode;
  fullWidth?: boolean;
}

export function AppLayout({ children, fullWidth = false }: AppLayoutProps) {
  const { user, health, loginDemo, logout } = useAuth();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);

  const handleSwitchRole = async (role: UserRole) => {
    setSwitching(true);
    try {
      await loginDemo(role);
      if (role === 'candidate') navigate('/challenges');
      else if (role === 'evaluator') navigate('/evaluator');
      else navigate('/admin/challenges');
    } finally {
      setSwitching(false);
    }
  };

  const navItems: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [];
  if (user?.role === 'candidate') {
    navItems.push({ to: '/challenges', label: 'Challenges', icon: Code2 });
  } else if (user?.role === 'evaluator') {
    navItems.push(
      { to: '/evaluator', label: 'Scorecards & Review', icon: ClipboardCheck },
      { to: '/evaluator/analytics', label: 'Cost Analytics', icon: BarChart3 },
      { to: '/admin/challenges', label: 'Challenges', icon: Settings2 },
    );
  } else if (user?.role === 'admin') {
    navItems.push(
      { to: '/admin/challenges', label: 'Challenge Console', icon: Settings2 },
      { to: '/evaluator', label: 'Scorecards & Review', icon: ClipboardCheck },
      { to: '/evaluator/analytics', label: 'Cost Analytics', icon: BarChart3 },
      { to: '/challenges', label: 'Candidate View', icon: Code2 },
    );
  }

  const roleBadgeClass =
    user?.role === 'admin'
      ? 'badge-purple'
      : user?.role === 'evaluator'
        ? 'badge-blue'
        : 'badge-green';

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#eef2ff] via-[#f5f3ff] to-[#ecfeff] text-slate-700 relative">
      {/* Subtle ambient pastel blobs for glassmorphism depth */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-violet-300/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-sky-300/20 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 h-14 border-b border-white/60 bg-white/70 backdrop-blur-xl shadow-sm">
        <div className="h-full max-w-[1600px] mx-auto px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform duration-200">
                <Cpu className="w-4 h-4 text-white" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-display font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                  AetherEval
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-200/80">
                    AI Studio
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-500 hidden sm:block">
                  Coding & Prompt Efficiency Platform
                </div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/evaluator'}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                        isActive
                          ? 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/80 shadow-sm'
                          : 'text-slate-600 hover:text-indigo-700 hover:bg-white/80 hover:shadow-sm hover:-translate-y-0.5'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {health && (
              <div
                className="hidden xl:flex items-center gap-1.5 text-[11px] text-slate-600 px-2.5 py-1 rounded-full bg-white/70 backdrop-blur-md border border-slate-200/80 shadow-sm"
                title={`Environment: ${health.environment} | Sandbox: ${health.sandbox_mode} | AI: ${health.default_ai_provider}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{health.sandbox_mode}</span>
                <span className="text-slate-300">·</span>
                <span>ai:{health.default_ai_provider}</span>
              </div>
            )}

            {/* Quick Demo Role Switcher */}
            {health?.environment === 'development' && (
              <div className="hidden lg:flex items-center gap-1 bg-white/60 backdrop-blur-md border border-slate-200/80 rounded-xl p-0.5 shadow-sm">
                <span className="text-[10px] uppercase tracking-wider text-slate-500 px-2 flex items-center gap-1">
                  <RefreshCw className={`w-2.5 h-2.5 ${switching ? 'animate-spin' : ''}`} />
                  Role
                </span>
                {(['candidate', 'evaluator', 'admin'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={switching}
                    onClick={() => handleSwitchRole(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-all duration-200 ${
                      user?.role === r
                        ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-indigo-700 hover:bg-white/80'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            {user && (
              <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200/80">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold text-slate-800 flex items-center justify-end gap-1.5">
                    {user.role === 'admin' ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-violet-600" />
                    ) : (
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    {user.full_name}
                  </div>
                  <div className="text-[11px] text-slate-500">{user.email}</div>
                </div>
                <span className={`${roleBadgeClass} capitalize`}>{user.role}</span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  title="Sign out"
                  className="p-1.5 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50/80 transition-all duration-200"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className={`relative z-10 ${fullWidth ? 'flex-1 flex flex-col min-h-0' : 'flex-1 max-w-[1600px] w-full mx-auto px-4 py-6'}`}>
        {children}
      </main>
    </div>
  );
}
