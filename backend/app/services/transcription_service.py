from __future__ import annotations

import json
from datetime import datetime
from typing import List, Optional
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import Session

from app.models.transcription import Transcription
from app.schemas.transcription import (
    PaginatedTranscriptions,
    TranscriptSegment,
    TranscriptionCreate,
    TranscriptionResponse,
    TranscriptionStats,
    TranscriptionUpdate,
)


def compute_word_count(text: str) -> int:
    cleaned = text.strip()
    if not cleaned:
        return 0
    return len(cleaned.split())


def _parse_segments(segments_json: Optional[str]) -> List[TranscriptSegment]:
    if not segments_json:
        return []
    try:
        raw = json.loads(segments_json)
        if isinstance(raw, list):
            return [TranscriptSegment(**item) for item in raw]
    except Exception:
        pass
    return []


def _parse_detected_languages(raw_json: Optional[str], fallback_lang: str) -> List[str]:
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, list):
                return [str(x) for x in parsed if x]
        except Exception:
            pass
    if fallback_lang and fallback_lang not in ("auto", "unsupported"):
        return [p.strip() for p in fallback_lang.split("+") if p.strip()]
    return []


def model_to_response(record: Transcription) -> TranscriptionResponse:
    return TranscriptionResponse(
        id=record.id,
        title=record.title,
        content=record.content,
        language=record.language,
        duration=record.duration,
        word_count=record.word_count,
        status=record.status,
        is_favorite=record.is_favorite,
        segments=_parse_segments(record.segments_json),
        detected_languages=_parse_detected_languages(record.detected_languages_json, record.language),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def create_transcription(db: Session, payload: TranscriptionCreate) -> TranscriptionResponse:
    segments_json = (
        json.dumps([seg.model_dump() for seg in payload.segments])
        if payload.segments is not None
        else "[]"
    )
    detected_langs_json = (
        json.dumps(payload.detected_languages)
        if payload.detected_languages is not None
        else json.dumps(_parse_detected_languages(None, payload.language))
    )
    record = Transcription(
        title=payload.title.strip(),
        content=payload.content,
        language=payload.language,
        duration=payload.duration,
        word_count=compute_word_count(payload.content),
        status=payload.status,
        is_favorite=payload.is_favorite,
        segments_json=segments_json,
        detected_languages_json=detected_langs_json,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return model_to_response(record)


def get_transcription(db: Session, transcription_id: str) -> Optional[TranscriptionResponse]:
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        return None
    return model_to_response(record)


def list_transcriptions(
    db: Session,
    page: int = 1,
    page_size: int = 12,
    search: Optional[str] = None,
    language: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    sort_by: str = "newest",
    favorites_only: bool = False,
) -> PaginatedTranscriptions:
    query = db.query(Transcription)

    if favorites_only:
        query = query.filter(Transcription.is_favorite.is_(True))

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transcription.title.ilike(pattern),
                Transcription.content.ilike(pattern),
            )
        )

    if language and language.strip() and language.lower() != "all":
        query = query.filter(Transcription.language == language.strip())

    if date_from is not None:
        query = query.filter(Transcription.created_at >= date_from)

    if date_to is not None:
        query = query.filter(Transcription.created_at <= date_to)

    if sort_by == "oldest":
        query = query.order_by(asc(Transcription.created_at))
    elif sort_by == "alphabetical":
        query = query.order_by(asc(func.lower(Transcription.title)))
    else:
        query = query.order_by(desc(Transcription.created_at))

    total = query.count()
    total_pages = max(1, (total + page_size - 1) // page_size)
    offset = (page - 1) * page_size
    records = query.offset(offset).limit(page_size).all()

    return PaginatedTranscriptions(
        items=[model_to_response(r) for r in records],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def search_transcriptions(
    db: Session,
    q: str,
    language: Optional[str] = None,
    limit: int = 25,
) -> List[TranscriptionResponse]:
    query = db.query(Transcription)
    if q.strip():
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Transcription.title.ilike(pattern),
                Transcription.content.ilike(pattern),
            )
        )
    if language and language.strip() and language.lower() != "all":
        query = query.filter(Transcription.language == language.strip())

    records = query.order_by(desc(Transcription.created_at)).limit(limit).all()
    return [model_to_response(r) for r in records]


def update_transcription(
    db: Session,
    transcription_id: str,
    payload: TranscriptionUpdate,
) -> Optional[TranscriptionResponse]:
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        return None

    if payload.title is not None:
        record.title = payload.title.strip()
    if payload.content is not None:
        record.content = payload.content
        record.word_count = compute_word_count(payload.content)
    if payload.language is not None:
        record.language = payload.language
    if payload.duration is not None:
        record.duration = payload.duration
    if payload.status is not None:
        record.status = payload.status
    if payload.is_favorite is not None:
        record.is_favorite = payload.is_favorite
    if payload.segments is not None:
        record.segments_json = json.dumps([seg.model_dump() for seg in payload.segments])
    if payload.detected_languages is not None:
        record.detected_languages_json = json.dumps(payload.detected_languages)

    db.commit()
    db.refresh(record)
    return model_to_response(record)


def delete_transcription(db: Session, transcription_id: str) -> bool:
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        return False
    db.delete(record)
    db.commit()
    return True


def toggle_favorite(db: Session, transcription_id: str) -> Optional[TranscriptionResponse]:
    record = db.query(Transcription).filter(Transcription.id == transcription_id).first()
    if not record:
        return None
    record.is_favorite = not bool(record.is_favorite)
    db.commit()
    db.refresh(record)
    return model_to_response(record)


def clear_all_transcriptions(db: Session) -> int:
    deleted_count = db.query(Transcription).delete()
    db.commit()
    return deleted_count


def get_stats(db: Session) -> TranscriptionStats:
    total_transcriptions = db.query(func.count(Transcription.id)).scalar() or 0
    total_duration = db.query(func.coalesce(func.sum(Transcription.duration), 0.0)).scalar() or 0.0
    total_words = db.query(func.coalesce(func.sum(Transcription.word_count), 0)).scalar() or 0
    lang_rows = (
        db.query(Transcription.language)
        .filter(Transcription.language.isnot(None))
        .distinct()
        .all()
    )
    languages = sorted({row[0] for row in lang_rows if row[0] and row[0] != "auto"})
    return TranscriptionStats(
        total_transcriptions=int(total_transcriptions),
        total_duration=float(total_duration),
        total_words=int(total_words),
        languages_detected=languages,
    )
