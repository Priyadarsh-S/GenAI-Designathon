import asyncio

import pytest

from app.services.sandbox.local_runner import LocalSubprocessRunner


@pytest.mark.asyncio
async def test_concurrent_sandbox_executions():
    runner = LocalSubprocessRunner()
    tests = [
        {
            "name": "double",
            "visibility": "public",
            "input_data": {"args": [21]},
            "expected_output": {"value": 42},
        }
    ]
    code = "def solve(x):\n    return x * 2\n"

    results = await asyncio.gather(
        *[
            runner.execute(
                language="python",
                code=code,
                entry_function="solve",
                test_cases=tests,
                timeout_seconds=3,
            )
            for _ in range(5)
        ]
    )

    assert all(r.status == "completed" and r.passed_count == 1 for r in results)
