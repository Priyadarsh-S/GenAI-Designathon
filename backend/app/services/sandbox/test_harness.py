import json
from typing import Any

RESULT_MARKER = "__ASSESSMENT_RESULT__:"


def build_python_harness(entry_function: str, test_cases: list[dict[str, Any]]) -> str:
    serialized_tests = json.dumps(test_cases)
    return f"""import importlib.util
import json
import sys
import time
import traceback

RESULT_MARKER = {RESULT_MARKER!r}
ENTRY_FN = {entry_function!r}
TESTS = json.loads({serialized_tests!r})

def run_all():
    results = []
    passed = 0
    try:
        spec = importlib.util.spec_from_file_location("candidate_solution", "solution.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    except Exception as exc:
        err = f"Syntax/ImportError: {{exc}}\\n{{traceback.format_exc()}}"
        for tc in TESTS:
            results.append({{
                "test_name": tc["name"],
                "visibility": tc.get("visibility", "public"),
                "passed": False,
                "actual_output": None,
                "expected_output": tc.get("expected_output", {{}}).get("value"),
                "error": str(exc),
                "duration_ms": 0,
            }})
        print(RESULT_MARKER + json.dumps({{"passed": 0, "total": len(TESTS), "results": results, "error": err}}))
        return

    fn = getattr(mod, ENTRY_FN, None)
    if fn is None:
        msg = f"Entry function '{{ENTRY_FN}}' not found in solution."
        for tc in TESTS:
            results.append({{
                "test_name": tc["name"],
                "visibility": tc.get("visibility", "public"),
                "passed": False,
                "actual_output": None,
                "expected_output": tc.get("expected_output", {{}}).get("value"),
                "error": msg,
                "duration_ms": 0,
            }})
        print(RESULT_MARKER + json.dumps({{"passed": 0, "total": len(TESTS), "results": results, "error": msg}}))
        return

    for tc in TESTS:
        t0 = time.perf_counter()
        inp = tc.get("input_data", {{}})
        args = inp.get("args", [])
        kwargs = inp.get("kwargs", {{}})
        expected = tc.get("expected_output", {{}}).get("value")
        try:
            actual = fn(*args, **kwargs)
            ok = actual == expected
            if ok:
                passed += 1
            results.append({{
                "test_name": tc["name"],
                "visibility": tc.get("visibility", "public"),
                "passed": ok,
                "actual_output": actual,
                "expected_output": expected,
                "error": None if ok else f"Expected {{expected!r}}, got {{actual!r}}",
                "duration_ms": int((time.perf_counter() - t0) * 1000),
            }})
        except Exception as exc:
            results.append({{
                "test_name": tc["name"],
                "visibility": tc.get("visibility", "public"),
                "passed": False,
                "actual_output": None,
                "expected_output": expected,
                "error": f"{{type(exc).__name__}}: {{exc}}",
                "duration_ms": int((time.perf_counter() - t0) * 1000),
            }})

    print(RESULT_MARKER + json.dumps({{"passed": passed, "total": len(TESTS), "results": results}}))

if __name__ == "__main__":
    run_all()
"""


def parse_harness_output(stdout: str, test_cases: list[dict[str, Any]]) -> tuple[int, int, list[dict[str, Any]], str]:
    clean_lines: list[str] = []
    parsed: dict[str, Any] | None = None
    for line in stdout.splitlines():
        if line.startswith(RESULT_MARKER):
            raw_json = line[len(RESULT_MARKER) :]
            parsed = json.loads(raw_json)
        else:
            clean_lines.append(line)

    if parsed is None:
        fallback_results = [
            {
                "test_name": tc["name"],
                "visibility": tc.get("visibility", "public"),
                "passed": False,
                "actual_output": None,
                "expected_output": tc.get("expected_output", {}).get("value"),
                "error": "No structured test output produced",
                "duration_ms": 0,
            }
            for tc in test_cases
        ]
        return 0, len(test_cases), fallback_results, "\n".join(clean_lines)

    return (
        int(parsed.get("passed", 0)),
        int(parsed.get("total", len(test_cases))),
        list(parsed.get("results", [])),
        "\n".join(clean_lines),
    )
