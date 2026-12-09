from __future__ import annotations

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import check_db_connection, get_db
from app.schemas.transcription import (
    HealthResponse,
    PaginatedTranscriptions,
    TranscriptionCreate,
    TranscriptionResponse,
    TranscriptionStats,
    TranscriptionUpdate,
)
from app.services import transcription_service
from app.services.whisper_service import whisper_engine

router = APIRouter(prefix="/api", tags=["voxora"])


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    db_ok = check_db_connection()
    whisper_ok, whisper_err = whisper_engine.get_status()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        database="connected" if db_ok else "disconnected",
        whisper_available=whisper_ok,
        whisper_model=settings.WHISPER_MODEL_SIZE,
        whisper_device=settings.WHISPER_DEVICE,
        supported_languages=["en", "hi", "kn", "auto"],
        whisper_error=whisper_err,
    )


@router.get("/transcriptions/stats", response_model=TranscriptionStats)
def get_transcription_stats(db: Session = Depends(get_db)) -> TranscriptionStats:
    return transcription_service.get_stats(db)


@router.get("/transcriptions/search", response_model=List[TranscriptionResponse])
def search_transcriptions(
    q: str = Query(default="", description="Search query for title and content"),
    language: Optional[str] = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> List[TranscriptionResponse]:
    return transcription_service.search_transcriptions(db=db, q=q, language=language, limit=limit)


@router.post(
    "/transcriptions",
    response_model=TranscriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_transcription(
    payload: TranscriptionCreate,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    return transcription_service.create_transcription(db=db, payload=payload)


@router.get("/transcriptions", response_model=PaginatedTranscriptions)
def list_transcriptions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    search: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None, description="Alias for search"),
    language: Optional[str] = Query(default=None),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    sort_by: str = Query(default="newest", pattern="^(newest|oldest|alphabetical)$"),
    favorites_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> PaginatedTranscriptions:
    return transcription_service.list_transcriptions(
        db=db,
        page=page,
        page_size=page_size,
        search=search or q,
        language=language,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        favorites_only=favorites_only,
    )


@router.get("/transcriptions/{transcription_id}", response_model=TranscriptionResponse)
def get_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    record = transcription_service.get_transcription(db=db, transcription_id=transcription_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transcription '{transcription_id}' not found.",
        )
    return record


@router.put("/transcriptions/{transcription_id}", response_model=TranscriptionResponse)
def update_transcription(
    transcription_id: str,
    payload: TranscriptionUpdate,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    record = transcription_service.update_transcription(
        db=db, transcription_id=transcription_id, payload=payload
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transcription '{transcription_id}' not found.",
        )
    return record


@router.delete("/transcriptions/{transcription_id}", status_code=status.HTTP_200_OK)
def delete_transcription(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> dict:
    deleted = transcription_service.delete_transcription(db=db, transcription_id=transcription_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transcription '{transcription_id}' not found.",
        )
    return {"deleted": True, "id": transcription_id}


@router.delete("/transcriptions", status_code=status.HTTP_200_OK)
def clear_all_transcriptions(db: Session = Depends(get_db)) -> dict:
    count = transcription_service.clear_all_transcriptions(db=db)
    return {"deleted_count": count}


@router.patch("/transcriptions/{transcription_id}/favorite", response_model=TranscriptionResponse)
def toggle_favorite(
    transcription_id: str,
    db: Session = Depends(get_db),
) -> TranscriptionResponse:
    record = transcription_service.toggle_favorite(db=db, transcription_id=transcription_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transcription '{transcription_id}' not found.",
        )
    return record
