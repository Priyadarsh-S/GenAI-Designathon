from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.scorecard import Scorecard
from app.models.session import AssessmentSession
from app.models.token_usage_log import TokenUsageLog


async def generate_scorecards_excel(db: AsyncSession) -> bytes:
    stmt = (
        select(Scorecard)
        .options(
            selectinload(Scorecard.session).selectinload(AssessmentSession.candidate),
            selectinload(Scorecard.session).selectinload(AssessmentSession.challenge),
            selectinload(Scorecard.session).selectinload(AssessmentSession.token_logs),
        )
        .order_by(Scorecard.total_score.desc())
    )
    res = await db.execute(stmt)
    cards = list(res.scalars().all())

    wb = Workbook()
    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")

    # Sheet 1: Scorecard Summary
    ws_summary = wb.active
    ws_summary.title = "Candidate Scorecards"
    summary_headers = [
        "Candidate Name",
        "Email",
        "Challenge",
        "Prompt Quality (40)",
        "Prompt Improvement (10)",
        "Test Cases (30)",
        "Debug Test Cases (20)",
        "Total Score (100)",
        "Tokens Used",
        "Tokens Saved",
        "Est. Cost (USD)",
        "Score / 1K Tokens",
        "Synthetic",
        "Evaluator Notes",
    ]
    ws_summary.append(summary_headers)
    for col_idx in range(1, len(summary_headers) + 1):
        cell = ws_summary.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")

    for card in cards:
        sess = card.session
        final_score = (
            card.evaluator_override_score
            if card.evaluator_override_score is not None
            else card.total_score
        )
        ws_summary.append(
            [
                sess.candidate.full_name if sess and sess.candidate else "Candidate",
                sess.candidate.email if sess and sess.candidate else "",
                sess.challenge.title if sess and sess.challenge else "",
                card.prompt_quality_score,
                card.prompt_improvement_score,
                card.test_cases_score,
                card.debug_test_cases_score,
                final_score,
                card.total_tokens_used,
                card.tokens_saved,
                card.estimated_cost_usd,
                card.efficiency_ratio,
                "Yes" if (sess and sess.is_synthetic) else "No",
                card.evaluator_notes,
            ]
        )

    # Sheet 2: Explainable Rubrics
    ws_explain = wb.create_sheet("Explainable Breakdown")
    explain_headers = ["Session ID", "Candidate", "Category", "Score", "Max Score", "Rationale", "Evidence"]
    ws_explain.append(explain_headers)
    for col_idx in range(1, len(explain_headers) + 1):
        cell = ws_explain.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font

    for card in cards:
        sess = card.session
        cand_name = sess.candidate.full_name if sess and sess.candidate else "Candidate"
        for comp in card.explanation.get("components", []):
            ws_explain.append(
                [
                    card.session_id,
                    cand_name,
                    comp.get("category", ""),
                    comp.get("score", 0),
                    comp.get("max_score", 0),
                    comp.get("rationale", ""),
                    " | ".join(comp.get("evidence", [])),
                ]
            )

    # Sheet 3: Per-Request Token Analytics
    ws_tokens = wb.create_sheet("Token Usage Logs")
    token_headers = [
        "Session ID",
        "Provider",
        "Model",
        "Raw Prompt Tokens",
        "Optimized Prompt Tokens",
        "Completion Tokens",
        "Total Tokens",
        "Tokens Saved",
        "Cumulative Tokens",
        "Budget %",
        "Warning Level",
        "Est. Cost (USD)",
    ]
    ws_tokens.append(token_headers)
    for col_idx in range(1, len(token_headers) + 1):
        cell = ws_tokens.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font

    token_res = await db.execute(select(TokenUsageLog).order_by(TokenUsageLog.created_at.asc()))
    for log in token_res.scalars().all():
        ws_tokens.append(
            [
                log.session_id,
                log.provider,
                log.model,
                log.raw_prompt_tokens,
                log.optimized_prompt_tokens,
                log.completion_tokens,
                log.total_tokens,
                log.tokens_saved,
                log.cumulative_tokens,
                log.budget_pct,
                log.warning_level,
                log.estimated_cost_usd,
            ]
        )

    for ws in (ws_summary, ws_explain, ws_tokens):
        for col in ws.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=10)
            ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 48)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
