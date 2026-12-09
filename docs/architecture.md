# Architecture & Protocol Reference

## 1. End-to-End Audio Pipeline

```text
Browser Microphone (Web Audio API)
  └─► Downsample to 16 kHz Mono Int16 PCM
        └─► WebSocket Binary Frames (WS /ws/transcribe)
              └─► FastAPI Receiver (non-blocking asyncio loop)
                    └─► Rolling Buffer (max 30s) + asyncio.Event
                          └─► Background inference_worker (loop.run_in_executor)
                                └─► Faster-Whisper (base/small, int8, task="transcribe")
                                      └─► Script & Romanized Hindi Detection (en, hi, kn)
                                            └─► JSON Transcript Segments (interim / final)
```

1. **Capture & Resampling**: `useLiveTranscription.ts` captures microphone audio via `navigator.mediaDevices.getUserMedia`, resamples from the browser's native sample rate to `16000 Hz`, and converts `Float32` samples to signed `Int16` PCM.
2. **Non-Blocking Streaming**: `backend/app/websocket/transcribe.py` receives binary PCM frames continuously in the WebSocket loop while a separate `inference_worker` `asyncio.Task` runs Faster-Whisper in a thread pool.
3. **Interim & Final Segments**: Interim updates (`is_final: false`, `beam_size=1`) stream progressively every ~1.2s of new audio; finalized segments (`is_final: true`, `beam_size=2`) flush every ~3.5s, on ~0.7s speech pauses, or on `stop`.

---

## 2. REST API Reference

Base prefix: `/api` (see `backend/app/api/routes.py`).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns `status`, `database`, `whisper_available`, `whisper_model`, `whisper_device`, and `supported_languages` (`["en", "hi", "kn", "auto"]`). |
| `GET` | `/api/transcriptions/stats` | Returns `total_transcriptions`, `total_duration`, `total_words`, and `languages_detected`. |
| `GET` | `/api/transcriptions/search` | Searches by `q` and optional `language` (`limit` 1–100). |
| `POST` | `/api/transcriptions` | Creates a new transcription record (`201 Created`). |
| `GET` | `/api/transcriptions` | Lists paginated transcriptions. Supports `page`, `page_size`, `search` (or `q` alias), `language`, `date_from`, `date_to`, `sort_by` (`newest` \| `oldest` \| `alphabetical`), and `favorites_only`. |
| `GET` | `/api/transcriptions/{id}` | Retrieves a single transcription by ID. |
| `PUT` | `/api/transcriptions/{id}` | Updates title, content, language, duration, status, segments, or `detected_languages`. |
| `PATCH` | `/api/transcriptions/{id}/favorite` | Toggles `is_favorite` on a transcription. |
| `DELETE` | `/api/transcriptions/{id}` | Deletes a single transcription. |
| `DELETE` | `/api/transcriptions` | Clears all transcription records. |

---

## 3. WebSocket Protocol Reference

**Endpoint:** `WS /ws/transcribe?language=<code|auto>`

Supported language codes: `en`, `hi`, `kn`, `auto` (invalid codes safely fall back to `auto`).

### Client → Server Messages

- **Binary Frames**: Raw `16000 Hz` mono signed `Int16` PCM audio chunks.
- **JSON Control Messages**:
  - `{"type": "config", "language": "auto" | "en" | "hi" | "kn"}` — Updates active language.
  - `{"type": "flush"}` — Finalizes currently buffered audio.
  - `{"type": "stop"}` — Finalizes remaining audio and triggers `completed` status.

### Server → Client Messages

- **Status Events**:
  - `{"type": "status", "status": "ready" | "processing" | "configured" | "unsupported" | "completed", ...}`
- **Transcript Events**:
  - `{"type": "transcript", "is_final": bool, "language": str, "detected_languages": string[], "segments": [...], "text": str, "chunks_received": int, "inference_ms": float}`
- **Error Events**:
  - `{"type": "error", "code": "WHISPER_UNAVAILABLE" | "INVALID_JSON" | "TRANSCRIPTION_FAILED", "message": str}`
