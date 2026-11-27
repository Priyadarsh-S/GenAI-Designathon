import type {
  Challenge,
  ChallengeCreatePayload,
  ChallengeUpdatePayload,
  CostAnalyticsSummary,
  ExecutionRun,
  HealthResponse,
  IntegrityEvent,
  PromptResponse,
  Scorecard,
  SessionDetail,
  TokenMeter,
  TokenResponse,
  User,
  UserRole,
} from '@/types/api';

const TOKEN_STORAGE_KEY = 'aethereval_access_token';
const USER_STORAGE_KEY = 'aethereval_user';

export class ApiError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;

  constructor(message: string, status = 500, code = 'API_ERROR', details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAuth(token: string, user: User): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearStoredAuth(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code = 'HTTP_ERROR';
    let details: Record<string, unknown> = {};

    try {
      const errBody = await response.json();
      if (errBody?.error) {
        message = errBody.error.message || message;
        code = errBody.error.code || code;
        details = errBody.error.details || {};
      } else if (errBody?.detail) {
        if (typeof errBody.detail === 'string') {
          message = errBody.detail;
        } else if (Array.isArray(errBody.detail)) {
          message = errBody.detail.map((d: { msg?: string; loc?: unknown[] }) => d.msg || JSON.stringify(d)).join('; ');
        }
      }
    } catch {
      // ignore non-json error bodies
    }

    throw new ApiError(message, response.status, code, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  // System
  health: () => request<HealthResponse>('/health'),

  // Auth
  login: (email: string, password: string) =>
    request<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { email: string; full_name: string; password: string; role: UserRole }) =>
    request<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoToken: (role: UserRole, email?: string) =>
    request<TokenResponse>('/api/v1/auth/demo-token', {
      method: 'POST',
      body: JSON.stringify({ role, ...(email ? { email } : {}) }),
    }),

  me: () => request<User>('/api/v1/auth/me'),

  // Candidate Challenges & Sessions
  listChallenges: () => request<Challenge[]>('/api/v1/sessions/challenges'),

  startSession: (challenge_id: string, language: string) =>
    request<SessionDetail>('/api/v1/sessions/start', {
      method: 'POST',
      body: JSON.stringify({ challenge_id, language }),
    }),

  getSession: (sessionId: string) => request<SessionDetail>(`/api/v1/sessions/${sessionId}`),

  autosaveSession: (sessionId: string, current_code: string, autosave_notes = '') =>
    request<SessionDetail>(`/api/v1/sessions/${sessionId}/autosave`, {
      method: 'POST',
      body: JSON.stringify({ current_code, autosave_notes }),
    }),

  injectBug: (sessionId: string) =>
    request<SessionDetail>(`/api/v1/sessions/${sessionId}/inject-bug`, {
      method: 'POST',
    }),

  submitSession: (sessionId: string) =>
    request<Scorecard>(`/api/v1/sessions/${sessionId}/submit`, {
      method: 'POST',
    }),

  // AI Chat & Token Meter
  sendPrompt: (
    sessionId: string,
    payload: {
      prompt: string;
      current_code?: string;
      provider?: string;
      include_last_error?: string;
    },
  ) =>
    request<PromptResponse>(`/api/v1/sessions/${sessionId}/prompt`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTokenMeter: (sessionId: string) => request<TokenMeter>(`/api/v1/sessions/${sessionId}/token-meter`),

  // Executions
  executeTests: (
    sessionId: string,
    payload: {
      code?: string;
      run_type: 'public' | 'submit' | 'debug';
      auto_inject_bug_on_pass?: boolean;
    },
  ) =>
    request<ExecutionRun>(`/api/v1/sessions/${sessionId}/execute`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listExecutions: (sessionId: string) => request<ExecutionRun[]>(`/api/v1/sessions/${sessionId}/executions`),

  // Integrity
  logIntegrityEvent: (
    sessionId: string,
    payload: {
      event_type: string;
      severity?: 'info' | 'warning' | 'flag';
      metadata?: Record<string, unknown>;
    },
  ) =>
    request<IntegrityEvent>(`/api/v1/sessions/${sessionId}/integrity`, {
      method: 'POST',
      body: JSON.stringify({
        event_type: payload.event_type,
        severity: payload.severity ?? 'info',
        metadata: payload.metadata ?? {},
      }),
    }),

  listIntegrityEvents: (sessionId: string) =>
    request<IntegrityEvent[]>(`/api/v1/sessions/${sessionId}/integrity`),

  // Evaluator & Analytics
  listScorecards: () => request<Scorecard[]>('/api/v1/evaluator/scorecards'),

  getScorecard: (sessionId: string) => request<Scorecard>(`/api/v1/evaluator/scorecards/${sessionId}`),

  reviewScorecard: (
    sessionId: string,
    payload: { evaluator_notes: string; evaluator_override_score: number | null },
  ) =>
    request<Scorecard>(`/api/v1/evaluator/scorecards/${sessionId}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAnalytics: () => request<CostAnalyticsSummary>('/api/v1/evaluator/analytics'),

  // Exports
  exportScorecardsJson: () => request<CostAnalyticsSummary>('/api/v1/exports/scorecards.json'),

  downloadScorecardsExcel: async () => {
    const token = getStoredToken();
    const headers = new Headers();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch('/api/v1/exports/scorecards.xlsx', { headers });
    if (!res.ok) {
      throw new ApiError('Failed to export Excel report', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'candidate_scorecards.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Admin Challenges
  adminListChallenges: () => request<Challenge[]>('/api/v1/admin/challenges'),

  adminGetChallenge: (challengeId: string) =>
    request<Challenge>(`/api/v1/admin/challenges/${challengeId}`),

  adminCreateChallenge: (payload: ChallengeCreatePayload) =>
    request<Challenge>('/api/v1/admin/challenges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateChallenge: (challengeId: string, payload: ChallengeUpdatePayload) =>
    request<Challenge>(`/api/v1/admin/challenges/${challengeId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export function buildTelemetryWsUrl(sessionId: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/v1/ws/sessions/${sessionId}/telemetry`;
}
