from __future__ import annotations

import asyncio
import json
import time
from typing import Optional
import numpy as np
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.config import logger
from app.services.whisper_service import whisper_engine

ws_router = APIRouter()

SAMPLE_RATE = 16000
INTERIM_SAMPLES = int(SAMPLE_RATE * 1.2)
FINALIZE_SAMPLES = int(SAMPLE_RATE * 3.5)
OVERLAP_SAMPLES = int(SAMPLE_RATE * 0.4)
PAUSE_SILENCE_SAMPLES = int(SAMPLE_RATE * 0.7)
MAX_BUFFER_SAMPLES = int(SAMPLE_RATE * 30)
VALID_WS_LANGUAGES = {"en", "hi", "kn", "auto"}


def normalize_language(lang: Optional[str]) -> str:
    if not lang:
        return "auto"
    cleaned = lang.strip().lower()
    return cleaned if cleaned in VALID_WS_LANGUAGES else "auto"


@ws_router.websocket("/ws/transcribe")
async def websocket_transcribe(websocket: WebSocket) -> None:
    await websocket.accept()
    language: str = normalize_language(websocket.query_params.get("language", "auto"))
    logger.info("[WebSocket] Connected (language=%s)", language)

    whisper_ok, whisper_err = whisper_engine.get_status()
    if not whisper_ok:
        await websocket.send_json(
            {
                "type": "error",
                "code": "WHISPER_UNAVAILABLE",
                "message": whisper_err
                or "Faster-Whisper is not configured. Install faster-whisper and ensure model weights are accessible.",
            }
        )
        await websocket.close(code=1011)
        return

    await websocket.send_json(
        {
            "type": "status",
            "status": "ready",
            "language": language,
            "message": "Connected to Voxora real-time transcription engine.",
        }
    )

    pending_audio = np.zeros(0, dtype=np.float32)
    overlap_audio = np.zeros(0, dtype=np.float32)
    last_interim_len = 0
    committed_seconds = 0.0
    chunks_received = 0
    silence_samples = 0
    speech_detected_in_buffer = False
    session_languages: List[str] = []

    audio_event = asyncio.Event()
    stop_event = asyncio.Event()
    flush_requested = False
    disconnected = False
    loop = asyncio.get_running_loop()

    async def run_inference(is_final: bool) -> None:
        nonlocal pending_audio, overlap_audio, last_interim_len, committed_seconds, silence_samples, speech_detected_in_buffer

        if pending_audio.size == 0:
            return

        audio_snapshot = pending_audio.copy()
        combined = (
            np.concatenate([overlap_audio, audio_snapshot])
            if overlap_audio.size > 0
            else audio_snapshot
        )
        offset = max(0.0, committed_seconds - (overlap_audio.size / SAMPLE_RATE))

        if not disconnected:
            await websocket.send_json({"type": "status", "status": "processing"})

        t0 = time.perf_counter()
        try:
            result = await loop.run_in_executor(
                None,
                whisper_engine.transcribe_pcm,
                combined,
                language,
                offset,
                is_final,
            )
        except Exception as exc:
            logger.exception("Whisper transcription error during WebSocket session")
            if not disconnected:
                await websocket.send_json(
                    {
                        "type": "error",
                        "code": "TRANSCRIPTION_FAILED",
                        "message": str(exc),
                    }
                )
            return

        inference_ms = round((time.perf_counter() - t0) * 1000, 1)

        if result.get("language") == "unsupported":
            if not disconnected:
                await websocket.send_json(
                    {
                        "type": "status",
                        "status": "unsupported",
                        "language": "unsupported",
                        "message": result.get(
                            "unsupported_notice",
                            "Unsupported or unclear language. Please speak in English, Hindi or Kannada.",
                        ),
                    }
                )
            if is_final:
                committed_seconds += audio_snapshot.size / SAMPLE_RATE
                pending_audio = pending_audio[audio_snapshot.size:].copy()
                last_interim_len = 0
                silence_samples = 0
                speech_detected_in_buffer = False
            else:
                last_interim_len = audio_snapshot.size
            return

        segments = []
        for seg in result.get("segments", []):
            if overlap_audio.size > 0 and seg["end"] <= committed_seconds + 0.05:
                continue
            segments.append({**seg, "is_final": is_final})

        for lang_code in result.get("detected_languages", []):
            if lang_code not in session_languages:
                session_languages.append(lang_code)

        transcript_out = " ".join(s["text"] for s in segments).strip()
        logger.info(
            "[WebSocket] Sent transcription segment (is_final=%s, count=%d, inference_ms=%.1f, chunks=%d, langs=%s, text=%s)",
            is_final,
            len(segments),
            inference_ms,
            chunks_received,
            session_languages,
            transcript_out,
        )
        if not disconnected:
            await websocket.send_json(
                {
                    "type": "transcript",
                    "is_final": is_final,
                    "language": "+".join(session_languages) if session_languages else result.get("language", language or "auto"),
                    "detected_languages": list(session_languages),
                    "segments": segments,
                    "text": transcript_out,
                    "chunks_received": chunks_received,
                    "inference_ms": inference_ms,
                }
            )

        if is_final:
            committed_seconds += audio_snapshot.size / SAMPLE_RATE
            if audio_snapshot.size >= OVERLAP_SAMPLES:
                overlap_audio = audio_snapshot[-OVERLAP_SAMPLES:].copy()
            else:
                overlap_audio = audio_snapshot.copy()
            # Slice off only the processed snapshot; keep any audio received during inference
            pending_audio = pending_audio[audio_snapshot.size:].copy()
            last_interim_len = 0
            silence_samples = 0
            speech_detected_in_buffer = False
        else:
            last_interim_len = audio_snapshot.size

    async def inference_worker() -> None:
        nonlocal flush_requested
        while not disconnected:
            await audio_event.wait()
            audio_event.clear()

            if disconnected:
                break

            if stop_event.is_set() or flush_requested:
                flush_requested = False
                if pending_audio.size > 0:
                    await run_inference(is_final=True)
                if stop_event.is_set():
                    if not disconnected:
                        await websocket.send_json({"type": "status", "status": "completed"})
                    break
                continue

            if pending_audio.size >= FINALIZE_SAMPLES:
                await run_inference(is_final=True)
            elif (
                speech_detected_in_buffer
                and silence_samples >= PAUSE_SILENCE_SAMPLES
                and pending_audio.size >= SAMPLE_RATE
            ):
                await run_inference(is_final=True)
            elif pending_audio.size - last_interim_len >= INTERIM_SAMPLES:
                await run_inference(is_final=False)

    worker_task = asyncio.create_task(inference_worker())

    try:
        while True:
            message = await websocket.receive()

            if message["type"] == "websocket.disconnect":
                disconnected = True
                audio_event.set()
                break

            if "bytes" in message and message["bytes"] is not None:
                raw_bytes = message["bytes"]
                if len(raw_bytes) < 2:
                    continue
                if len(raw_bytes) % 2 != 0:
                    raw_bytes = raw_bytes[:-1]
                pcm_int16 = np.frombuffer(raw_bytes, dtype=np.int16)
                pcm_float32 = pcm_int16.astype(np.float32) / 32768.0
                pending_audio = np.concatenate([pending_audio, pcm_float32])
                if pending_audio.size > MAX_BUFFER_SAMPLES:
                    pending_audio = pending_audio[-MAX_BUFFER_SAMPLES:].copy()

                chunks_received += 1
                chunk_rms = float(np.sqrt(np.mean(np.square(pcm_float32))))
                if chunk_rms >= 0.004:
                    speech_detected_in_buffer = True
                    silence_samples = 0
                else:
                    silence_samples += pcm_float32.size

                if (
                    pending_audio.size >= FINALIZE_SAMPLES
                    or (
                        speech_detected_in_buffer
                        and silence_samples >= PAUSE_SILENCE_SAMPLES
                        and pending_audio.size >= SAMPLE_RATE
                    )
                    or (pending_audio.size - last_interim_len >= INTERIM_SAMPLES)
                ):
                    audio_event.set()

            elif "text" in message and message["text"] is not None:
                try:
                    payload = json.loads(message["text"])
                except json.JSONDecodeError:
                    await websocket.send_json(
                        {
                            "type": "error",
                            "code": "INVALID_JSON",
                            "message": "Malformed JSON control message.",
                        }
                    )
                    continue

                if not isinstance(payload, dict):
                    continue

                msg_type = payload.get("type")
                if msg_type == "config":
                    language = normalize_language(payload.get("language"))
                    await websocket.send_json(
                        {"type": "status", "status": "configured", "language": language}
                    )
                elif msg_type == "flush":
                    flush_requested = True
                    audio_event.set()
                elif msg_type == "stop":
                    stop_event.set()
                    audio_event.set()
                    await worker_task
                    break

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected.")
    except Exception as exc:
        logger.exception("Unexpected WebSocket error: %s", exc)
    finally:
        disconnected = True
        audio_event.set()
        if not worker_task.done():
            worker_task.cancel()
