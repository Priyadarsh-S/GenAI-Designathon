import uuid
from datetime import UTC, datetime

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Scorecard(Base):
    __tablename__ = "scorecards"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("assessment_sessions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    prompt_quality_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    prompt_improvement_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    test_cases_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    debug_test_cases_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    total_tokens_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tokens_saved: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_cost_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    efficiency_ratio: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    explanation: Mapped[dict] = mapped_column(JSON, default=dict)
    evaluator_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    evaluator_override_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    reviewed_by: Mapped[str | None] = mapped_column(String(120), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC), nullable=False
    )

    session = relationship("AssessmentSession", back_populates="scorecard")
