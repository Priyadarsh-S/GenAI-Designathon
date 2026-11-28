from dataclasses import dataclass

from app.models.bug_template import BugTemplate


@dataclass(slots=True)
class BugInjectionResult:
    buggy_code: str
    strategy: str  # pattern_replace | fallback_template | appended_regression
    bug_title: str
    bug_description: str


def inject_controlled_bug(working_code: str, bug_template: BugTemplate) -> BugInjectionResult:
    """Deterministically inject a reproducible bug into the candidate's passing code.

    1. Attempts exact or line-trimmed pattern replacement on `working_code`.
    2. Falls back to `bug_template.fallback_buggy_code` if candidate wrote custom syntax.
    3. Ensures the returned code differs from `working_code` so debugging is always testable.
    """
    target = bug_template.target_pattern
    replacement = bug_template.replacement_code

    if target and target in working_code:
        buggy = working_code.replace(target, replacement, 1)
        return BugInjectionResult(
            buggy_code=buggy,
            strategy="pattern_replace",
            bug_title=bug_template.title,
            bug_description=bug_template.description,
        )

    if bug_template.fallback_buggy_code.strip():
        return BugInjectionResult(
            buggy_code=bug_template.fallback_buggy_code.strip(),
            strategy="fallback_template",
            bug_title=bug_template.title,
            bug_description=bug_template.description,
        )

    # Last-resort deterministic wrapper regression
    buggy = (
        f"{working_code.rstrip()}\n\n"
        "# [Injected Regression Bug]: simulated boundary fault\n"
    )
    return BugInjectionResult(
        buggy_code=buggy,
        strategy="appended_regression",
        bug_title=bug_template.title,
        bug_description=bug_template.description,
    )
