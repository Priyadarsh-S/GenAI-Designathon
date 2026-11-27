# AetherEval — AI-Assisted Coding Challenge Assessment Platform

> **Evaluate how engineers build, debug, and optimize with AI — not just whether their code compiles.**

AetherEval is a full-stack technical assessment platform designed for modern AI-augmented software engineering interviews. Instead of banning AI assistants, it embeds an instrumented AI Pair Programmer directly inside a timed coding workspace and evaluates candidates across **solution correctness**, **prompt engineering clarity**, **token-budget discipline**, and **controlled regression debugging**.

---

## 1. System Architecture

```mermaid
flowchart LR
    UI["React 19 + TypeScript + Vite Frontend\n(Monaco IDE, Recharts, Tailwind)"]
    API["FastAPI Backend (/api/v1)"]
    WS["WebSocket / SSE Telemetry\n(Event Bus)"]
    AI["AI Gateway\n(Mock | Gemini | OpenAI)"]
    OPT["Token Optimizer\n(Sliding Window + Unified Diff + Advisor)"]
    SB["Sandboxed Runner\n(Local | Docker Multi-Language)"]
    BUG["Controlled Bug Injector"]
    SCORE["Explainable Rubric Engine\n(100-pt Breakdown)"]
    DB["SQLite / SQLAlchemy Async\n(+ Optional Redis / Celery)"]

    UI <-->|REST + JWT| API
    UI <-->|Live Token Meter| WS
    API --> OPT --> AI
    API --> SB
    SB -->|On 100% Phase 1 Pass| BUG
    API --> SCORE
    API <--> DB
    OPT --> WS
```

### Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy (Async + `aiosqlite`), Pydantic v2, Alembic, JWT (`HS256`), `openpyxl` |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS 3, React Router v7, `@monaco-editor/react`, Recharts, Lucide Icons |
| **AI Providers** | Pluggable `AIGateway` supporting `mock` (deterministic sandbox), `gemini` (`gemini-2.5-flash`), and `openai` (`gpt-4o-mini`) |
| **Execution Sandbox** | `local` subprocess or `docker` container runner supporting `python`, `javascript`, `java`, `cpp`, `go` |

---

## 2. Key Features & Capabilities

### A. Two-Phase Assessment Lifecycle (`CODING` → `BUG_INJECTED` → `DEBUGGING` → `SUBMITTED`)
1. **Phase 1 — Build Solution (`CODING`)**: Candidates read the problem specification, review public test cases, collaborate with the AI Pair Programmer, edit code in Monaco, and run `public` or `submit` test suites.
2. **Phase 2 — Controlled Regression Debugging (`BUG_INJECTED` → `DEBUGGING`)**: As soon as a candidate's solution passes all tests in Phase 1 (with `auto_inject_bug_on_pass=true`, or manually triggered), the platform injects a realistic regression bug from the challenge's `BugTemplate` into the workspace. The candidate must diagnose the failure, fix it surgically, and pass the `debug` suite.
3. **Final Submission (`SUBMITTED`)**: Locks the workspace and computes an **Explainable 100-Point Scorecard**.

### B. Token Optimizer & Live Telemetry Meter
Every AI prompt passes through `app/services/token_optimizer/`:
- **Context Reduction (`context_reducer.py`)**:
  - **Pinned Compact System Prompt**: Includes challenge title once instead of repeating the full problem description every turn.
  - **Sliding Window + Summarizer**: Keeps only the most recent `max_recent_turns` (default `4`) turns in full and summarizes older turns.
  - **Unified Diff Code Injection**: Sends `difflib.unified_diff` patches when smaller than 80% of the file, or omits code completely (`unchanged_code_omitted`) if unchanged.
- **Prompt Efficiency Advisor (`prompt_advisor.py`)**:
  - Flags verbose prompts (`>180 words`), copy-pasted problem statements, large raw code blocks pasted into chat, vague debug prompts lacking error context, and near-duplicate turns (`>85%` similarity).
  - Generates a `compression_suggestion` when prompts exceed 90 words.
- **Live Budget Meter (`meter.py` + `tracker.py`)**:
  - Broadcasts real-time snapshots over WebSocket (`/api/v1/ws/sessions/{session_id}/telemetry`) and SSE.
  - Enforces budget warning thresholds (`normal` < 75%, `warning` ≥ 75%, `critical` ≥ 90%, `exceeded` ≥ 100% returning HTTP `429`).
  - Tracks per-turn token trend, cumulative usage, tokens saved, and blended USD cost.

### C. Explainable 100-Point Scoring Rubric (`app/services/scoring/`)
Every scorecard breaks down into four transparent categories with explicit `rationale` and `evidence` bullets:

| Category | Default Weight | What It Measures |
| :--- | :---: | :--- |
| **Prompt Quality** | **40 pts** | Clarity keywords & concise turn length (`8–160` words, 15 pts), technical/complexity constraint framing (15 pts), token budget efficiency & savings ratio (10 pts), minus penalties for bloat (`>220` words) and duplicate turns (`>85%` similarity). |
| **Prompt Improvement** | **10 pts** | Rewards 1-shot 100% passes (9/10) or multi-turn progression in test pass rates, incorporation of test/error feedback, and debug-focused follow-ups. |
| **Test Cases** | **30 pts** | Pass ratio on the latest `submit` run (or best `public` run if no submit run exists) across public and hidden test cases. |
| **Debug Test Cases** | **20 pts** | Pass ratio on the latest `debug` run (16 pts) plus **surgical patch precision** (4 pts) measuring diff similarity against `buggy_code` so targeted fixes outscore full rewrites. |

Additionally, the platform computes:
- **Efficiency Ratio**: `total_score / max(0.1, tokens_used / 1000.0)` — points earned per 1,000 tokens consumed.

### D. Integrity & Proctoring Audit Trail
- The candidate workspace automatically records proctoring events via `POST /api/v1/sessions/{session_id}/integrity`:
  - `tab_switch` (`warning`) via `document.visibilitychange`
  - `focus_lost` (`info`) via `window.blur`
  - `paste_detected` (`warning`) when pasting >120 characters into the Monaco editor
- Evaluators and admins inspect the chronological audit log inside the Scorecard Detail view.

### E. Evaluator Analytics, Overrides & Exports
- **Cohort Cost & Efficiency Dashboard (`/evaluator/analytics`)**: Visualizes rubric breakdowns (stacked bar chart), tokens used vs. saved, and the **Efficiency Frontier** scatter plot (Total Score vs. Token Consumption).
- **Manual Review & Override**: Evaluators can record qualitative `evaluator_notes` and set an `evaluator_override_score` (`0–100`) on any scorecard.
- **Exports**: Download formatted multi-sheet Excel workbooks (`candidate_scorecards.xlsx`) or structured JSON (`scorecards.json`).

### F. Admin Challenge Authoring Console (`/admin/challenges`)
- View both published and draft challenges including hidden test cases and bug templates.
- Create new challenges with multi-language starter/reference code, `public`/`hidden`/`debug` test cases, controlled bug templates, and custom rubric weights.
- Edit challenge metadata and toggle publish status live.

---

## 3. User Roles & Frontend Routes

| Role | Demo Account (`demo1234`) | Primary Routes | Capabilities |
| :--- | :--- | :--- | :--- |
| **Candidate** | `candidate@hirepro-demo.local` | `/challenges`, `/session/:sessionId` | Browse published challenges, start timed sessions, write/run code in Monaco, chat with AI Pair Programmer, monitor live Token Meter, debug injected bugs, submit for scoring. |
| **Evaluator** | `evaluator@hirepro-demo.local` | `/evaluator`, `/evaluator/scorecards/:sessionId`, `/evaluator/analytics` | View ranked scorecards, inspect prompt/code evolution & proctoring logs, override scores & add review notes, analyze token economics, export `.xlsx` / `.json`. |
| **Admin** | `admin@hirepro-demo.local` | `/admin/challenges` (+ Evaluator & Candidate routes) | Author challenges, configure hidden tests & bug templates, publish/unpublish challenges, and access all evaluator/candidate views. |

> In development mode, `/login` provides **Instant Demo Access** buttons for all three roles, and the top navigation bar includes a one-click **Role Switcher**.

---

## 4. Concrete Walkthrough & Examples

### Example 1: End-to-End Candidate Session (`Sliding Window Rate Limiter`)

1. **Problem Specification**:
   - Function: `evaluate_requests(limit: int, window_sec: int, timestamps: list[int]) -> list[bool]`
   - Rule: A request at time `t` is allowed if fewer than `limit` prior accepted requests occurred in `(t - window_sec, t]`. Requests at `ts - window_sec` have expired.
   - Budget: `10,000 tokens` · Time limit: `45 minutes`.

2. **Phase 1 — Concise Prompting**:
   - Candidate writes:
     > *"Implement evaluate_requests(limit, window_sec, timestamps) in Python using collections.deque with O(1) amortized per request. Handle limit <= 0, empty timestamps, and expire timestamps <= ts - window_sec."*
   - **Optimizer Output**: Strategy `sliding_window(4)+full_initial_code`, uses ~`390` tokens, saves `420` tokens vs. naive full-context repetition, and scores high on both clarity and constraint framing.

3. **Phase 2 — Controlled Bug Injection**:
   - Candidate clicks **Run Public Tests** (or **Run All Tests**). All tests pass (`5/5`).
   - Backend automatically injects bug template **`Off-by-one Window Expiration Boundary`**:
     - Replaces: `while window and window[0] <= cutoff:`
     - With: `while window and window[0] < cutoff:`
   - Workspace transitions to `BUG_INJECTED` and displays a red diagnostic banner.

4. **Surgical Debugging**:
   - Candidate checks the failing debug test `debug_exact_expiry_at_5s` (expected `[true, true, true]`, got `[true, false, true]`) and sends a targeted prompt with `Attach latest test error` enabled:
     > *"Public test exact_window_boundary_expires failed after bug injection. Fix the boundary comparison <= cutoff in the deque eviction loop without changing other logic."*
   - Optimizer sends only a compact **unified diff** (`sliding_window(4)+unified_diff`), saving `680` tokens.
   - Candidate runs **Run Debug Suite** → `2/2` debug tests pass with high code similarity (`>70%`) to the buggy baseline, earning full marks (`20/20`) on Debug Test Cases.

---

### Example 2: Comparing High-Efficiency vs. High-Burn Candidates (Seeded Cohort)

The database auto-seeds 5 synthetic candidate sessions (`candidates_5_pack.json`) on startup so the Evaluator Console immediately demonstrates contrasting prompting behaviors:

| Candidate | Prompting Behavior | Tokens Used | Tokens Saved | Test & Debug Outcome | Evaluator Takeaway |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Aarav Sharma** | 2 concise, constraint-rich turns (`O(1)` amortized, exact boundary `<= cutoff`) | **~675** | **1,100** | 5/5 submit, 2/2 debug | **Benchmark high-efficiency engineer** — top score per 1K tokens. |
| **Sneha Iyer** | 2 focused turns; explicitly cites failing test output `[True, False, True]` | **~680** | **1,030** | 5/5 submit, 2/2 debug | **Precision debugger** — resolved regression in a single debug turn. |
| **Priya Nair** | 3 turns; started minimal, refined cleanly using test failure feedback | **~1,085** | **1,510** | 5/5 submit, 2/2 debug | **Strong iterative refiner** — rewarded in Prompt Improvement rubric. |
| **Rohan Mehta** | 3 verbose (`>180` words), near-duplicate turns + vague *"Fix the bug please"* | **~7,630** (>76% budget) | **1,160** | 4/5 submit, 1/2 debug | **High token burn** — penalized for prompt bloat, repetition, and partial fix. |
| **Vikram Patel** | 2 short turns; stopped before passing all initial tests | **~725** | **590** | 3/5 submit, no debug | **Incomplete** — never triggered Phase 2 bug injection (`0/20` debug). |

---

## 5. Seeded Coding Challenges

| Slug | Title | Difficulty | Entry Function | Time / Budget | Controlled Bug Injected |
| :--- | :--- | :---: | :--- | :---: | :--- |
| `sliding-window-rate-limiter` | Sliding Window Rate Limiter | `medium` | `evaluate_requests` | 45m / 10,000 tok | `<= cutoff` changed to `< cutoff` (off-by-one boundary) |
| `error-spike-log-aggregator` | Service Error Spike Aggregator | `easy` | `aggregate_error_spikes` | 35m / 9,000 tok | `cnt >= threshold` changed to `cnt > threshold` |
| `ttl-lru-cache-simulator` | LRU Cache with Per-Key TTL | `hard` | `simulate_ttl_cache` | 50m / 14,000 tok | `popitem(last=False)` changed to `last=True` (evicts MRU) |
| `order-book-matcher` | Limit Order Book Matcher | `medium` | `match_orders` | 45m / 12,000 tok | Settles trade at taker's incoming price instead of resting price |

---

## 6. REST & WebSocket API Reference

All API routes are prefixed with `/api/v1` (except `/health`).

| Domain | Method & Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **System** | `GET /health` | Public | Returns service status, environment, `sandbox_mode`, `queue_mode`, `default_ai_provider`. |
| **Auth** | `POST /auth/register` | Public | Register user (`candidate`, `evaluator`, `admin`) and issue JWT. |
| | `POST /auth/login` | Public | Email/password sign-in returning JWT `TokenResponse`. |
| | `POST /auth/demo-token` | Public | Issue demo JWT by `role` (used by Instant Demo Access & Role Switcher). |
| | `GET /auth/me` | Authenticated | Return current user profile. |
| **Sessions** | `GET /sessions/challenges` | Authenticated | List published challenges (hidden test cases stripped). |
| | `POST /sessions/start` | Authenticated | Start a timed `AssessmentSession` in a selected language. |
| | `GET /sessions/{id}` | Owner / Reviewer | Get full session state, `remaining_seconds`, `token_meter`, `revisions`. |
| | `POST /sessions/{id}/autosave` | Owner | Save `current_code` and `autosave_notes`. |
| | `POST /sessions/{id}/inject-bug` | Owner | Manually trigger Phase 2 bug injection. |
| | `POST /sessions/{id}/submit` | Owner | Finalize session and return `ScorecardOut`. |
| **AI & Meter** | `POST /sessions/{id}/prompt` | Owner | Run Prompt Advisor + Context Reducer + AI Gateway; update Token Meter. |
| | `GET /sessions/{id}/token-meter` | Owner / Reviewer | Fetch current `TokenMeterOut` and per-revision trend. |
| | `WS /ws/sessions/{id}/telemetry` | Session | Live WebSocket stream of `token_meter_snapshot` & `token_meter_update`. |
| | `GET /sessions/{id}/telemetry/stream` | Authenticated | Server-Sent Events (SSE) telemetry fallback. |
| **Execution** | `POST /sessions/{id}/execute` | Owner | Run `public`, `submit`, or `debug` tests in sandbox; auto-injects bug on Phase 1 pass. |
| | `GET /sessions/{id}/executions` | Owner / Reviewer | List execution history for a session. |
| **Integrity** | `POST /sessions/{id}/integrity` | Owner | Record proctoring event (`tab_switch`, `focus_lost`, `paste_detected`). |
| | `GET /sessions/{id}/integrity` | Admin / Evaluator | Retrieve chronological integrity audit log. |
| **Evaluator** | `GET /evaluator/scorecards` | Admin / Evaluator | List all candidate scorecards sorted by score. |
| | `GET /evaluator/scorecards/{id}` | Admin / Evaluator | Fetch enriched scorecard with explanation breakdown. |
| | `PATCH /evaluator/scorecards/{id}/review` | Admin / Evaluator | Save `evaluator_notes` and optional `evaluator_override_score`. |
| | `GET /evaluator/analytics` | Admin / Evaluator | Cohort cost & efficiency summary (`CostAnalyticsSummary`). |
| **Exports** | `GET /exports/scorecards.xlsx` | Admin / Evaluator | Download styled Excel workbook of all scorecards. |
| | `GET /exports/scorecards.json` | Admin / Evaluator | Download JSON analytics export. |
| **Admin** | `GET /admin/challenges` | Admin / Evaluator | List all challenges (including drafts, hidden tests, bug templates). |
| | `GET /admin/challenges/{id}` | Admin / Evaluator | Get full challenge details. |
| | `POST /admin/challenges` | Admin | Create a new challenge with tests, bug templates, and rubric. |
| | `PATCH /admin/challenges/{id}` | Admin | Update metadata, token budget, time limit, or `is_published`. |

---

## 7. Repository Layout

```text
GenAI-Designathon/
├── backend/
│   ├── app/
│   │   ├── api/v1/              # FastAPI routers (auth, sessions, ai_chat, executions, evaluator, exports, integrity, admin_challenges, ws_telemetry)
│   │   ├── core/                # Config, Async SQLAlchemy DB, JWT security, exceptions, event bus
│   │   ├── models/              # ORM models (User, Challenge, TestCase, BugTemplate, Rubric, AssessmentSession, PromptRevision, ExecutionRun, TokenUsageLog, IntegrityLog, Scorecard)
│   │   ├── schemas/             # Pydantic request/response contracts
│   │   ├── seeds/               # 4 challenge JSONs + 5 synthetic candidates + seed_runner.py
│   │   └── services/
│   │       ├── ai/              # AIGateway + Mock / Gemini / OpenAI providers
│   │       ├── export/          # openpyxl Excel scorecard exporter
│   │       ├── sandbox/         # Local & Docker test runners + bug_injector
│   │       ├── scoring/         # Explainable 4-component rubric engine
│   │       └── token_optimizer/ # Context reducer, sliding-window summarizer, prompt advisor, meter, tracker
│   └── tests/                   # Unit, integration, and load tests (pytest)
└── frontend/
    └── src/
        ├── components/
        │   ├── layout/          # AppLayout (role navigation, health status, quick role switcher)
        │   ├── ui/              # PhaseStepper, ScorecardView
        │   └── workspace/       # TokenMeterPanel (Recharts + WS), AiAssistantPanel
        ├── context/             # AuthContext (JWT session, demo login, /health)
        ├── lib/                 # Typed API client (api.ts), formatting helpers (format.ts)
        ├── pages/               # AuthPage, CandidateChallengesPage, WorkspacePage, EvaluatorScorecardsPage, EvaluatorScorecardDetailPage, EvaluatorAnalyticsPage, AdminChallengesPage
        └── types/               # TypeScript interfaces mirroring backend Pydantic schemas
```

---

## 8. Running Locally

### 1. Start the Backend
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

### 2. Start the Frontend
```powershell
cd frontend
npm install
npm run dev
```
- Web App: `http://127.0.0.1:5173` (Vite proxies `/api`, `/health`, and `/ws` to `127.0.0.1:8000`).

### 3. Run Verification Checks
- **Backend Tests**:
  ```powershell
  .\backend\.venv\Scripts\python.exe -m pytest -q backend\tests
  ```
- **Frontend TypeScript & Production Build**:
  ```powershell
  cd frontend
  npm run build
  ```
