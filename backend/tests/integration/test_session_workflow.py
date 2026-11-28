import pytest


@pytest.mark.asyncio
async def test_full_candidate_workflow_prompt_execute_inject_bug_debug_score(client):
    # 1. Authenticate candidate and list seeded challenges
    auth_res = await client.post("/api/v1/auth/demo-token", json={"role": "candidate"})
    assert auth_res.status_code == 200
    headers = {"Authorization": f"Bearer {auth_res.json()['access_token']}"}

    challenges_res = await client.get("/api/v1/sessions/challenges", headers=headers)
    assert challenges_res.status_code == 200
    rate_limiter = next(
        c for c in challenges_res.json() if c["slug"] == "sliding-window-rate-limiter"
    )

    # 2. Start timed session
    start_res = await client.post(
        "/api/v1/sessions/start",
        headers=headers,
        json={"challenge_id": rate_limiter["id"], "language": "python"},
    )
    assert start_res.status_code == 201
    session_id = start_res.json()["id"]
    assert start_res.json()["phase"] == "CODING"

    # 3. Autosave & record integrity event
    auto_res = await client.post(
        f"/api/v1/sessions/{session_id}/autosave",
        headers=headers,
        json={"current_code": start_res.json()["current_code"], "autosave_notes": "Initial check"},
    )
    assert auto_res.status_code == 200
    integ_res = await client.post(
        f"/api/v1/sessions/{session_id}/integrity",
        headers=headers,
        json={"event_type": "tab_switch", "severity": "info", "metadata": {"count": 1}},
    )
    assert integ_res.status_code == 201

    # 4. Vague prompt first -> produces stub -> public tests fail
    vague_res = await client.post(
        f"/api/v1/sessions/{session_id}/prompt",
        headers=headers,
        json={"prompt": "help"},
    )
    assert vague_res.status_code == 200

    fail_run = await client.post(
        f"/api/v1/sessions/{session_id}/execute",
        headers=headers,
        json={"run_type": "public"},
    )
    assert fail_run.status_code == 200
    assert fail_run.json()["passed_count"] < fail_run.json()["total_count"]
    assert fail_run.json()["bug_injected"] is False

    # 5. Refined prompt -> working code -> submit passes & injects reproducible bug
    refined_res = await client.post(
        f"/api/v1/sessions/{session_id}/prompt",
        headers=headers,
        json={
            "prompt": (
                "Implement evaluate_requests using deque with O(n) complexity, handling "
                "limit <= 0 and exact window expiration at ts - window_sec."
            ),
            "include_last_error": "Public tests returned empty list",
        },
    )
    assert refined_res.status_code == 200
    assert refined_res.json()["token_meter"]["tokens_used"] > 0

    pass_run = await client.post(
        f"/api/v1/sessions/{session_id}/execute",
        headers=headers,
        json={"run_type": "submit", "auto_inject_bug_on_pass": True},
    )
    assert pass_run.status_code == 200
    assert pass_run.json()["passed_count"] == pass_run.json()["total_count"]
    assert pass_run.json()["bug_injected"] is True
    assert pass_run.json()["new_phase"] == "BUG_INJECTED"

    # 6. Verify injected bug fails debug tests
    broken_debug = await client.post(
        f"/api/v1/sessions/{session_id}/execute",
        headers=headers,
        json={"run_type": "debug"},
    )
    assert broken_debug.status_code == 200
    assert broken_debug.json()["passed_count"] < broken_debug.json()["total_count"]

    # 7. Debug prompt -> AI fixes bug -> debug tests pass
    debug_prompt = await client.post(
        f"/api/v1/sessions/{session_id}/prompt",
        headers=headers,
        json={
            "prompt": "Fix the off-by-one boundary bug so timestamps <= ts - window_sec expire.",
            "include_last_error": "exact_window_boundary_expires failed",
        },
    )
    assert debug_prompt.status_code == 200
    assert debug_prompt.json()["phase"] == "DEBUGGING"

    fixed_debug = await client.post(
        f"/api/v1/sessions/{session_id}/execute",
        headers=headers,
        json={"run_type": "debug"},
    )
    assert fixed_debug.status_code == 200
    assert fixed_debug.json()["passed_count"] == fixed_debug.json()["total_count"]

    # 8. Submit & verify explainable 100-point scorecard
    score_res = await client.post(f"/api/v1/sessions/{session_id}/submit", headers=headers)
    assert score_res.status_code == 200
    card = score_res.json()
    assert card["test_cases_score"] == 30.0
    assert card["debug_test_cases_score"] == 20.0
    assert card["total_score"] >= 70.0
    assert len(card["explanation"]["components"]) == 4
