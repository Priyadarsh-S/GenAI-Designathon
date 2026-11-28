import uuid
from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Challenge(Base):
    __tablename__ = "challenges"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), default="medium", nullable=False)
    supported_languages: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["python"])
    starter_code: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    reference_solution: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    entry_function: Mapped[str] = mapped_column(String(120), default="solve", nullable=False)
    time_limit_minutes: Mapped[int] = mapped_column(Integer, default=45, nullable=False)
    token_budget: Mapped[int] = mapped_column(Integer, default=12000, nullable=False)
    system_instruction: Mapped[str] = mapped_column(
        Text,
        default=(
            "You are a concise coding assistant. Return clean, production-grade code in a single "
            "fenced code block matching the requested language, plus a 1-2 line explanation."
        ),
        nullable=False,
    )
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    test_cases = relationship("TestCase", back_populates="challenge", cascade="all, delete-orphan")
    bug_templates = relationship("BugTemplate", back_populates="challenge", cascade="all, delete-orphan")
    rubric = relationship(
        "Rubric", back_populates="challenge", uselist=False, cascade="all, delete-orphan"
    )
