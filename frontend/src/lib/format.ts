export function formatDurationSeconds(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatCurrencyUsd(amount: number): string {
  if (amount === 0) return '$0.0000';
  if (amount < 0.01) return `$${amount.toFixed(5)}`;
  return `$${amount.toFixed(4)}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat().format(n);
}

export function difficultyBadgeClass(difficulty: string): string {
  switch (difficulty.toLowerCase()) {
    case 'easy':
      return 'badge-green';
    case 'medium':
      return 'badge-yellow';
    case 'hard':
      return 'badge-red';
    default:
      return 'badge-blue';
  }
}

export function phaseBadgeMeta(phase: string): { label: string; className: string } {
  switch (phase) {
    case 'CODING':
      return { label: 'Phase 1 · Coding', className: 'badge-blue' };
    case 'BUG_INJECTED':
      return { label: 'Phase 2 · Bug Injected', className: 'badge-red' };
    case 'DEBUGGING':
      return { label: 'Phase 2 · Debugging', className: 'badge-yellow' };
    case 'SUBMITTED':
      return { label: 'Submitted', className: 'badge-green' };
    case 'EXPIRED':
      return { label: 'Expired', className: 'badge-red' };
    default:
      return { label: phase, className: 'badge-purple' };
  }
}

export function monacoLanguage(lang: string): string {
  switch (lang.toLowerCase()) {
    case 'python':
      return 'python';
    case 'javascript':
      return 'javascript';
    case 'java':
      return 'java';
    case 'cpp':
      return 'cpp';
    case 'go':
      return 'go';
    default:
      return 'plaintext';
  }
}

export function saveRecentSession(sessionId: string, title: string, language: string): void {
  try {
    const key = 'aethereval_recent_sessions';
    const existing = JSON.parse(localStorage.getItem(key) || '[]') as Array<{
      id: string;
      title: string;
      language: string;
      updatedAt: string;
    }>;
    const filtered = existing.filter((s) => s.id !== sessionId);
    filtered.unshift({ id: sessionId, title, language, updatedAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(filtered.slice(0, 6)));
  } catch {
    // ignore storage quota
  }
}

export function getRecentSessions(): Array<{
  id: string;
  title: string;
  language: string;
  updatedAt: string;
}> {
  try {
    return JSON.parse(localStorage.getItem('aethereval_recent_sessions') || '[]');
  } catch {
    return [];
  }
}
