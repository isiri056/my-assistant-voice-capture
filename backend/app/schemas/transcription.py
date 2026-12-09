from __future__ import annotations

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict


class TranscriptSegment(BaseModel):
    id: str
    start: float = Field(ge=0.0)
    end: float = Field(ge=0.0)
    text: str
    language: Optional[str] = None
    is_final: bool = True


class TranscriptionBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    content: str = Field(default="")
    language: str = Field(default="auto", min_length=1, max_length=64)
    duration: float = Field(default=0.0, ge=0.0)
    status: str = Field(default="completed", pattern="^(recording|paused|completed|failed)$")
    is_favorite: bool = False
    segments: Optional[List[TranscriptSegment]] = None
    detected_languages: Optional[List[str]] = None


class TranscriptionCreate(TranscriptionBase):
    pass


class TranscriptionUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    content: Optional[str] = None
    language: Optional[str] = Field(default=None, min_length=1, max_length=64)
    duration: Optional[float] = Field(default=None, ge=0.0)
    status: Optional[str] = Field(default=None, pattern="^(recording|paused|completed|failed)$")
    is_favorite: Optional[bool] = None
    segments: Optional[List[TranscriptSegment]] = None
    detected_languages: Optional[List[str]] = None


class TranscriptionResponse(BaseModel):
    id: str
    title: str
    content: str
    language: str
    duration: float
    word_count: int
    status: str
    is_favorite: bool
    segments: List[TranscriptSegment] = Field(default_factory=list)
    detected_languages: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaginatedTranscriptions(BaseModel):
    items: List[TranscriptionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class TranscriptionStats(BaseModel):
    total_transcriptions: int
    total_duration: float
    total_words: int
    languages_detected: List[str]


class HealthResponse(BaseModel):
    status: str
    database: str
    whisper_available: bool
    whisper_model: str
    whisper_device: str
    supported_languages: List[str]
    whisper_error: Optional[str] = None
