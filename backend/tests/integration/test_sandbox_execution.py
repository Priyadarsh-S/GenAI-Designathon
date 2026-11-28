import pytest

from app.services.sandbox.local_runner import LocalSubprocessRunner


@pytest.mark.asyncio
async def test_local_sandbox_timeout_and_syntax_isolation():
    runner = LocalSubprocessRunner()
    tests = [
        {
            "name": "basic",
            "visibility": "public",
            "input_data": {"args": [1]},
            "expected_output": {"value": 2},
        }
    ]

    # Syntax error handled cleanly
    res_syntax = await runner.execute(
        language="python",
        code="def solve(x):\n    return (x\n",
        entry_function="solve",
        test_cases=tests,
        timeout_seconds=2,
    )
    assert res_syntax.passed_count == 0
    assert res_syntax.test_results[0]["passed"] is False

    # Infinite loop terminated by timeout
    res_timeout = await runner.execute(
        language="python",
        code="def solve(x):\n    while True:\n        pass\n",
        entry_function="solve",
        test_cases=tests,
        timeout_seconds=1,
    )
    assert res_timeout.status == "timeout"
    assert res_timeout.passed_count == 0
