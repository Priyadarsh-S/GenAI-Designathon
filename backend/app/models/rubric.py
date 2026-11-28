import uuid

from sqlalchemy import JSON, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Rubric(Base):
    __tablename__ = "rubrics"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    challenge_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("challenges.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    prompt_quality_max: Mapped[int] = mapped_column(Integer, default=40, nullable=False)
    prompt_improvement_max: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    test_cases_max: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    debug_test_cases_max: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    criteria: Mapped[list[dict]] = mapped_column(
        JSON,
        default=lambda: [
            {"key": "clarity_specificity", "weight": 15, "description": "Clear requirements & edge cases"},
            {"key": "constraint_framing", "weight": 15, "description": "Specifies complexity, types, API contract"},
            {"key": "context_efficiency", "weight": 10, "description": "Avoids redundant/bloated context"},
        ],
    )

    challenge = relationship("Challenge", back_populates="rubric")
