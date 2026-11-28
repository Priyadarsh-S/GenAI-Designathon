from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.analytics import CostAnalyticsSummary
from app.services.analytics_service import get_cost_analytics_summary
from app.services.export.excel_exporter import generate_scorecards_excel

router = APIRouter(prefix="/exports", tags=["Scorecard Exports"])


@router.get("/scorecards.xlsx")
async def export_scorecards_xlsx(
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> Response:
    content = await generate_scorecards_excel(db)
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="candidate_scorecards.xlsx"'},
    )


@router.get("/scorecards.json", response_model=CostAnalyticsSummary)
async def export_scorecards_json(
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> CostAnalyticsSummary:
    return await get_cost_analytics_summary(db)
