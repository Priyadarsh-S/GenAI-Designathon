import uuid

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class BugTemplate(Base):
    __tablename__ = "bug_templates"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    challenge_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("challenges.id", ondelete="CASCADE"), index=True, nullable=False
    )
    language: Mapped[str] = mapped_column(String(32), default="python", nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    bug_type: Mapped[str] = mapped_column(String(64), default="logic_regression", nullable=False)
    target_pattern: Mapped[str] = mapped_column(Text, nullable=False)
    replacement_code: Mapped[str] = mapped_column(Text, nullable=False)
    fallback_buggy_code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    expected_behavior_hint: Mapped[str] = mapped_column(Text, default="", nullable=False)
    debug_test_cases: Mapped[list[dict]] = mapped_column(JSON, default=list)

    challenge = relationship("Challenge", back_populates="bug_templates")
