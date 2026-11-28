from io import BytesIO

import pytest
from openpyxl import load_workbook


@pytest.mark.asyncio
async def test_seeded_five_candidates_and_excel_export(client):
    eval_auth = await client.post("/api/v1/auth/demo-token", json={"role": "evaluator"})
    assert eval_auth.status_code == 200
    headers = {"Authorization": f"Bearer {eval_auth.json()['access_token']}"}

    # Verify 5 synthetic candidates seeded + analytics endpoint
    analytics_res = await client.get("/api/v1/evaluator/analytics", headers=headers)
    assert analytics_res.status_code == 200
    analytics = analytics_res.json()
    assert analytics["total_sessions_scored"] >= 5
    synthetic = [c for c in analytics["candidates"] if c["is_synthetic"]]
    assert len(synthetic) == 5

    # Verify Excel export contains all 3 worksheets and synthetic candidates
    xlsx_res = await client.get("/api/v1/exports/scorecards.xlsx", headers=headers)
    assert xlsx_res.status_code == 200
    assert "spreadsheetml" in xlsx_res.headers["content-type"]

    wb = load_workbook(BytesIO(xlsx_res.content))
    assert set(wb.sheetnames) == {
        "Candidate Scorecards",
        "Explainable Breakdown",
        "Token Usage Logs",
    }
    ws_summary = wb["Candidate Scorecards"]
    assert ws_summary.max_row >= 6  # header + 5 synthetic candidates
