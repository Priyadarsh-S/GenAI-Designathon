export type UserRole = 'admin' | 'candidate' | 'evaluator';

export interface User {
  user_id: string;
  email: string;
  full_name: string;
  role: UserRole;
}

export interface TokenResponse extends User {
  access_token: string;
  token_type: string;
}

export interface HealthResponse {
  status: string;
  app_name: string;
  environment: string;
  sandbox_mode: string;
  queue_mode: string;
  default_ai_provider: string;
  timestamp: string;
}

export interface TestCase {
  id: string;
  name: string;
  visibility: 'public' | 'hidden' | 'debug' | string;
  input_data: Record<string, unknown>;
  expected_output: Record<string, unknown>;
  weight: number;
  timeout_seconds: number;
  order_index: number;
}

export interface BugTemplate {
  id: string;
  language: string;
  title: string;
  description: string;
  bug_type: string;
  expected_behavior_hint: string;
}

export interface Rubric {
  prompt_quality_max: number;
  prompt_improvement_max: number;
  test_cases_max: number;
  debug_test_cases_max: number;
  criteria: Array<Record<string, unknown>>;
}

export interface Challenge {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard' | string;
  supported_languages: string[];
  starter_code: Record<string, string>;
  entry_function: string;
  time_limit_minutes: number;
  token_budget: number;
  is_published: boolean;
  created_at: string;
  test_cases: TestCase[];
  bug_templates: BugTemplate[];
  rubric: Rubric | null;
}

export interface ChallengeCreatePayload {
  slug: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  supported_languages: string[];
  starter_code: Record<string, string>;
  reference_solution: Record<string, string>;
  entry_function: string;
  time_limit_minutes: number;
  token_budget: number;
  system_instruction: string;
  is_published: boolean;
  test_cases: Array<{
    name: string;
    visibility: 'public' | 'hidden' | 'debug';
    input_data: Record<string, unknown>;
    expected_output: Record<string, unknown>;
    weight: number;
    timeout_seconds: number;
    order_index: number;
  }>;
  bug_templates: Array<{
    language: string;
    title: string;
    description: string;
    bug_type: string;
    target_pattern: string;
    replacement_code: string;
    fallback_buggy_code: string;
    expected_behavior_hint: string;
    debug_test_cases: Array<Record<string, unknown>>;
  }>;
  rubric: Rubric;
}

export interface ChallengeUpdatePayload {
  title?: string;
  description?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  time_limit_minutes?: number;
  token_budget?: number;
  is_published?: boolean;
}

export interface TokenTrendPoint {
  revision_number: number;
  prompt_tokens: number;
  completion_tokens: number;
  tokens_saved: number;
  cumulative_tokens: number;
}

export interface TokenMeter {
  session_id: string;
  token_budget: number;
  tokens_used: number;
  tokens_remaining: number;
  tokens_saved: number;
  usage_pct: number;
  warning_level: 'normal' | 'warning' | 'critical' | 'exceeded' | string;
  warning_message: string | null;
  estimated_cost_usd: number;
  actionable_hints: string[];
  trend: TokenTrendPoint[];
}

export interface PromptRevision {
  id: string;
  revision_number: number;
  phase: string;
  prompt_text: string;
  ai_response_text: string;
  generated_code: string;
  code_snapshot: string;
  ai_provider: string;
  ai_model: string;
  context_strategy: string;
  prompt_tokens: number;
  completion_tokens: number;
  saved_tokens: number;
  efficiency_hints: string[];
  created_at: string;
}

export type SessionPhase = 'CODING' | 'BUG_INJECTED' | 'DEBUGGING' | 'SUBMITTED' | 'EXPIRED' | string;

export interface SessionDetail {
  id: string;
  challenge_id: string;
  candidate_id: string;
  language: string;
  phase: SessionPhase;
  status: 'active' | 'completed' | 'expired' | string;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  last_autosave_at: string | null;
  current_code: string;
  autosave_notes: string;
  conversation_summary: string;
  injected_bug_id: string | null;
  bug_injected_at: string | null;
  tokens_used: number;
  tokens_saved: number;
  token_budget: number;
  is_synthetic: boolean;
  remaining_seconds: number;
  token_meter: TokenMeter;
  revisions: PromptRevision[];
  bug_description: string | null;
  metadata: {
    challenge_title?: string;
    [key: string]: unknown;
  };
}

export interface PromptResponse {
  revision_id: string;
  revision_number: number;
  phase: SessionPhase;
  ai_response: string;
  generated_code: string;
  provider: string;
  model: string;
  context_strategy: string;
  raw_prompt_tokens: number;
  optimized_prompt_tokens: number;
  completion_tokens: number;
  tokens_saved: number;
  efficiency_hints: string[];
  compression_suggestion: string | null;
  token_meter: TokenMeter;
}

export interface TestCaseResult {
  test_name: string;
  visibility: string;
  passed: boolean;
  actual_output: unknown;
  expected_output: unknown;
  error: string | null;
  duration_ms: number;
}

export interface ExecutionRun {
  id: string;
  session_id: string;
  run_type: 'public' | 'submit' | 'debug' | string;
  language: string;
  status: string;
  passed_count: number;
  total_count: number;
  test_results: TestCaseResult[];
  stdout: string;
  stderr: string;
  duration_ms: number;
  created_at: string;
  bug_injected?: boolean;
  bug_title?: string | null;
  bug_description?: string | null;
  new_phase?: string | null;
}

export interface CriterionExplanation {
  category: string;
  score: floatOrNumber;
  max_score: floatOrNumber;
  rationale: string;
  evidence: string[];
}

type floatOrNumber = number;

export interface ScorecardExplanation {
  weights?: Record<string, number>;
  components?: CriterionExplanation[];
  token_analytics?: {
    tokens_used: number;
    tokens_saved: number;
    token_budget: number;
    estimated_cost_usd: number;
    score_per_1k_tokens: number;
  };
}

export interface Scorecard {
  id: string;
  session_id: string;
  candidate_name: string | null;
  candidate_email: string | null;
  challenge_title: string | null;
  prompt_quality_score: number;
  prompt_improvement_score: number;
  test_cases_score: number;
  debug_test_cases_score: number;
  total_score: number;
  total_tokens_used: number;
  tokens_saved: number;
  estimated_cost_usd: number;
  efficiency_ratio: number;
  explanation: ScorecardExplanation;
  evaluator_notes: string;
  evaluator_override_score: number | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CandidateCostComparisonItem {
  session_id: string;
  candidate_name: string;
  candidate_email: string;
  challenge_title: string;
  total_score: number;
  prompt_quality_score: number;
  prompt_improvement_score: number;
  test_cases_score: number;
  debug_test_cases_score: number;
  total_tokens_used: number;
  tokens_saved: number;
  estimated_cost_usd: number;
  efficiency_ratio: number;
  is_synthetic: boolean;
}

export interface CostAnalyticsSummary {
  total_sessions_scored: number;
  average_score: number;
  average_tokens_used: number;
  average_tokens_saved: number;
  total_estimated_cost_usd: number;
  candidates: CandidateCostComparisonItem[];
}

export interface IntegrityEvent {
  id: string;
  session_id: string;
  event_type: string;
  severity: 'info' | 'warning' | 'flag' | string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}
