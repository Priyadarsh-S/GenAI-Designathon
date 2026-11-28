import uuid
from datetime import UTC, datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class PromptRevision(Base):
    __tablename__ = "prompt_revisions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("assessment_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)
    phase: Mapped[str] = mapped_column(String(32), default="CODING", nullable=False)
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    ai_response_text: Mapped[str] = mapped_column(Text, nullable=False)
    generated_code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    code_snapshot: Mapped[str] = mapped_column(Text, default="", nullable=False)
    ai_provider: Mapped[str] = mapped_column(String(32), default="mock", nullable=False)
    ai_model: Mapped[str] = mapped_column(String(64), default="mock-coder-v1", nullable=False)
    context_strategy: Mapped[str] = mapped_column(String(64), default="sliding_window_diff", nullable=False)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    saved_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    efficiency_hints: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    session = relationship("AssessmentSession", back_populates="revisions")
