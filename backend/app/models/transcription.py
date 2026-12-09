from __future__ import annotations

import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Transcription(Base):
    __tablename__ = "transcriptions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    title = Column(String(255), nullable=False, index=True)
    content = Column(Text, nullable=False, default="")
    language = Column(String(64), nullable=False, default="auto", index=True)
    duration = Column(Float, nullable=False, default=0.0)
    word_count = Column(Integer, nullable=False, default=0)
    status = Column(String(32), nullable=False, default="completed")
    is_favorite = Column(Boolean, nullable=False, default=False, index=True)
    segments_json = Column(Text, nullable=True)
    detected_languages_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
