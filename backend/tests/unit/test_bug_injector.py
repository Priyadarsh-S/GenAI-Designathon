from app.models.bug_template import BugTemplate
from app.services.sandbox.bug_injector import inject_controlled_bug


def test_inject_controlled_bug_pattern_and_fallback():
    tpl = BugTemplate(
        challenge_id="c1",
        language="python",
        title="Off-by-one boundary",
        description="Uses < instead of <=",
        target_pattern="while window and window[0] <= cutoff:",
        replacement_code="while window and window[0] < cutoff:",
        fallback_buggy_code="def evaluate_requests(limit, window_sec, timestamps):\n    return [False] * len(timestamps)\n",
    )

    working = "def evaluate_requests(limit, window_sec, timestamps):\n    while window and window[0] <= cutoff:\n        pass\n"
    res1 = inject_controlled_bug(working, tpl)
    assert res1.strategy == "pattern_replace"
    assert "window[0] < cutoff:" in res1.buggy_code

    custom_code = "def evaluate_requests(limit, window_sec, timestamps):\n    return [True for _ in timestamps]\n"
    res2 = inject_controlled_bug(custom_code, tpl)
    assert res2.strategy == "fallback_template"
    assert "return [False] * len(timestamps)" in res2.buggy_code
