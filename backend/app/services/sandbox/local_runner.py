import asyncio
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from app.services.sandbox.language_registry import get_language_spec
from app.services.sandbox.runner_base import SandboxResult, SandboxRunner
from app.services.sandbox.test_harness import build_python_harness, parse_harness_output


class LocalSubprocessRunner(SandboxRunner):
    """Restricted temporary-directory subprocess runner for zero-dependency execution."""

    async def execute(
        self,
        *,
        language: str,
        code: str,
        entry_function: str,
        test_cases: list[dict[str, Any]],
        timeout_seconds: int = 5,
    ) -> SandboxResult:
        get_language_spec(language)
        if language.lower() != "python":
            return SandboxResult(
                status="failed",
                passed_count=0,
                total_count=len(test_cases),
                test_results=[
                    {
                        "test_name": tc["name"],
                        "visibility": tc.get("visibility", "public"),
                        "passed": False,
                        "error": f"Local runner supports Python; set SANDBOX_MODE=docker for {language}.",
                        "duration_ms": 0,
                    }
                    for tc in test_cases
                ],
                stderr=f"Local subprocess execution currently supports Python only (requested: {language}).",
            )

        def _run_sync() -> SandboxResult:
            t0 = time.perf_counter()
            with tempfile.TemporaryDirectory(prefix="agy_sandbox_") as tmp_dir:
                tmp_path = Path(tmp_dir)
                (tmp_path / "solution.py").write_text(code, encoding="utf-8")
                (tmp_path / "harness.py").write_text(
                    build_python_harness(entry_function, test_cases), encoding="utf-8"
                )

                env = {
                    "PATH": os.environ.get("PATH", ""),
                    "PYTHONIOENCODING": "utf-8",
                    "PYTHONDONTWRITEBYTECODE": "1",
                }
                try:
                    proc = subprocess.run(
                        [sys.executable, "-I", "harness.py"],
                        cwd=str(tmp_path),
                        check=False,
                        capture_output=True,
                        text=True,
                        timeout=timeout_seconds,
                        env=env,
                    )
                except subprocess.TimeoutExpired:
                    elapsed = int((time.perf_counter() - t0) * 1000)
                    return SandboxResult(
                        status="timeout",
                        passed_count=0,
                        total_count=len(test_cases),
                        test_results=[
                            {
                                "test_name": tc["name"],
                                "visibility": tc.get("visibility", "public"),
                                "passed": False,
                                "error": f"Execution timed out after {timeout_seconds}s",
                                "duration_ms": elapsed,
                            }
                            for tc in test_cases
                        ],
                        stderr=f"TimeoutExpired after {timeout_seconds}s",
                        duration_ms=elapsed,
                    )

                elapsed = int((time.perf_counter() - t0) * 1000)
                passed, total, results, clean_stdout = parse_harness_output(proc.stdout, test_cases)
                status = "completed" if proc.returncode == 0 else "failed"
                return SandboxResult(
                    status=status,
                    passed_count=passed,
                    total_count=total,
                    test_results=results,
                    stdout=clean_stdout,
                    stderr=proc.stderr.strip(),
                    duration_ms=elapsed,
                )

        return await asyncio.to_thread(_run_sync)
