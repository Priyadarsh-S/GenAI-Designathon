import asyncio
import logging
import tempfile
import time
from pathlib import Path
from typing import Any

from app.core.config import get_settings
from app.services.sandbox.language_registry import get_language_spec
from app.services.sandbox.local_runner import LocalSubprocessRunner
from app.services.sandbox.runner_base import SandboxResult, SandboxRunner
from app.services.sandbox.test_harness import build_python_harness, parse_harness_output

logger = logging.getLogger(__name__)


class DockerSandboxRunner(SandboxRunner):
    """Ephemeral Docker container runner with network disabled & memory/CPU caps.

    Gracefully falls back to LocalSubprocessRunner if Docker SDK/daemon is unavailable.
    """

    def __init__(self) -> None:
        self._fallback = LocalSubprocessRunner()

    async def execute(
        self,
        *,
        language: str,
        code: str,
        entry_function: str,
        test_cases: list[dict[str, Any]],
        timeout_seconds: int = 5,
    ) -> SandboxResult:
        spec = get_language_spec(language)
        settings = get_settings()

        try:
            import docker
        except ImportError:
            logger.warning("docker package not installed; using LocalSubprocessRunner")
            return await self._fallback.execute(
                language=language,
                code=code,
                entry_function=entry_function,
                test_cases=test_cases,
                timeout_seconds=timeout_seconds,
            )

        def _run_container() -> SandboxResult:
            t0 = time.perf_counter()
            client = docker.from_env()
            with tempfile.TemporaryDirectory(prefix="agy_docker_") as tmp_dir:
                tmp_path = Path(tmp_dir)
                (tmp_path / f"solution{spec.file_extension}").write_text(code, encoding="utf-8")
                (tmp_path / "harness.py").write_text(
                    build_python_harness(entry_function, test_cases), encoding="utf-8"
                )
                container = client.containers.run(
                    spec.docker_image,
                    command=["python", "harness.py"],
                    working_dir="/sandbox",
                    volumes={str(tmp_path): {"bind": "/sandbox", "mode": "ro"}},
                    network_disabled=True,
                    mem_limit=f"{settings.max_memory_mb}m",
                    nano_cpus=500_000_000,
                    detach=True,
                )
                try:
                    result = container.wait(timeout=timeout_seconds)
                    logs = container.logs(stdout=True, stderr=True).decode("utf-8", errors="replace")
                    exit_code = result.get("StatusCode", 1)
                except Exception as exc:
                    container.kill()
                    elapsed = int((time.perf_counter() - t0) * 1000)
                    return SandboxResult(
                        status="timeout",
                        passed_count=0,
                        total_count=len(test_cases),
                        stderr=f"Docker execution aborted: {exc}",
                        duration_ms=elapsed,
                    )
                finally:
                    container.remove(force=True)

            elapsed = int((time.perf_counter() - t0) * 1000)
            passed, total, results, clean_stdout = parse_harness_output(logs, test_cases)
            return SandboxResult(
                status="completed" if exit_code == 0 else "failed",
                passed_count=passed,
                total_count=total,
                test_results=results,
                stdout=clean_stdout,
                duration_ms=elapsed,
            )

        try:
            return await asyncio.to_thread(_run_container)
        except Exception as exc:
            logger.warning("Docker daemon unavailable (%s); falling back to local runner", exc)
            return await self._fallback.execute(
                language=language,
                code=code,
                entry_function=entry_function,
                test_cases=test_cases,
                timeout_seconds=timeout_seconds,
            )


def get_sandbox_runner() -> SandboxRunner:
    settings = get_settings()
    if settings.sandbox_mode == "docker":
        return DockerSandboxRunner()
    return LocalSubprocessRunner()
