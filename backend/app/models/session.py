import uuid
from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AssessmentSession(Base):
    __tablename__ = "assessment_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    challenge_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("challenges.id", ondelete="CASCADE"), index=True, nullable=False
    )
    candidate_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    language: Mapped[str] = mapped_column(String(32), default="python", nullable=False)
    phase: Mapped[str] = mapped_column(String(32), default="CODING", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active", nullable=False)

    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_autosave_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    current_code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    autosave_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    conversation_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    last_summarized_revision: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    injected_bug_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    pre_bug_code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    buggy_code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    bug_injected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    tokens_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    tokens_saved: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    token_budget: Mapped[int] = mapped_column(Integer, default=12000, nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    challenge = relationship("Challenge")
    candidate = relationship("User")
    revisions = relationship(
        "PromptRevision", back_populates="session", cascade="all, delete-orphan", order_by="PromptRevision.revision_number"
    )
    execution_runs = relationship("ExecutionRun", back_populates="session", cascade="all, delete-orphan")
    token_logs = relationship("TokenUsageLog", back_populates="session", cascade="all, delete-orphan")
    integrity_logs = relationship("IntegrityLog", back_populates="session", cascade="all, delete-orphan")
    scorecard = relationship("Scorecard", back_populates="session", uselist=False, cascade="all, delete-orphan")
