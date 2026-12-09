from __future__ import annotations

import threading
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

from app.core.config import logger, settings


ALLOWED_LANGUAGES = {"en", "hi", "kn"}
UNSUPPORTED_MESSAGE = "Unsupported or unclear language. Please speak in English, Hindi or Kannada."


def has_unsupported_script(text: str) -> bool:
    """Return True if text contains characters from unsupported non-Latin scripts (Arabic, Japanese, CJK, etc.)."""
    for ch in text:
        cp = ord(ch)
        if (
            0x0600 <= cp <= 0x06FF  # Arabic
            or 0x0750 <= cp <= 0x077F  # Arabic Supplement
            or 0x0590 <= cp <= 0x05FF  # Hebrew
            or 0x0400 <= cp <= 0x04FF  # Cyrillic
            or 0x3040 <= cp <= 0x30FF  # Hiragana & Katakana
            or 0x4E00 <= cp <= 0x9FFF  # CJK Unified Ideographs
            or 0xAC00 <= cp <= 0xD7AF  # Hangul
            or 0x0E00 <= cp <= 0x0E7F  # Thai
            or 0x0D80 <= cp <= 0x0DFF  # Sinhala
        ):
            return True
    return False


ROMANIZED_HINDI_MARKERS = {
    "aaj", "hum", "aap", "main", "mein", "hai", "hain", "hoon", "ho",
    "kar", "rahe", "raha", "rahi", "ka", "ki", "ke", "ko", "se", "ne",
    "par", "ye", "yeh", "woh", "kya", "kaise", "kaisa", "kaisi", "bahut",
    "accha", "acha", "laga", "abhi", "apna", "apni", "apne", "humara",
    "hamara", "mera", "meri", "tera", "tum", "nahi", "nahin", "haan",
    "theek", "bhi", "aur", "lekin", "kyunki", "baare", "mujhe",
}


def detect_languages_in_text(text: str, primary_lang: str) -> List[str]:
    """Identify supported languages (en, hi, kn) in recognized text, including Romanized Hindi."""
    import re

    has_devanagari = any("\u0900" <= ch <= "\u097f" for ch in text)
    has_kannada = any("\u0c80" <= ch <= "\u0cff" for ch in text)

    latin_words = [w.lower() for w in re.findall(r"[A-Za-z]+", text)]
    hindi_marker_hits = [w for w in latin_words if w in ROMANIZED_HINDI_MARKERS]
    non_hindi_latin = [w for w in latin_words if w not in ROMANIZED_HINDI_MARKERS]

    has_romanized_hindi = len(hindi_marker_hits) >= 2
    has_english = len(non_hindi_latin) >= 1

    langs: List[str] = []
    if has_english:
        langs.append("en")
    if has_devanagari or has_romanized_hindi:
        langs.append("hi")
    if has_kannada:
        langs.append("kn")

    if not langs and primary_lang in ALLOWED_LANGUAGES:
        langs.append(primary_lang)
    return langs


class WhisperEngine:
    """Thread-safe wrapper around Faster-Whisper for real-time audio chunk transcription."""

    def __init__(self) -> None:
        self._model: Any = None
        self._lock = threading.Lock()
        self._load_error: Optional[str] = None
        self._package_available: Optional[bool] = None

    def is_package_installed(self) -> bool:
        if self._package_available is not None:
            return self._package_available
        try:
            import faster_whisper  # noqa: F401
            self._package_available = True
        except Exception as exc:
            self._package_available = False
            self._load_error = f"faster-whisper is not installed: {exc}"
        return self._package_available

    def get_status(self) -> Tuple[bool, Optional[str]]:
        if not self.is_package_installed():
            return False, self._load_error
        if self._load_error:
            return False, self._load_error
        return True, None

    def _ensure_model(self) -> Any:
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is not None:
                return self._model
            try:
                from faster_whisper import WhisperModel

                logger.info(
                    "Loading Faster-Whisper model '%s' on device='%s' (compute_type='%s')...",
                    settings.WHISPER_MODEL_SIZE,
                    settings.WHISPER_DEVICE,
                    settings.WHISPER_COMPUTE_TYPE,
                )
                self._model = WhisperModel(
                    settings.WHISPER_MODEL_SIZE,
                    device=settings.WHISPER_DEVICE,
                    compute_type=settings.WHISPER_COMPUTE_TYPE,
                )
                self._load_error = None
                logger.info("[Whisper] Model loaded successfully (%s).", settings.WHISPER_MODEL_SIZE)
                return self._model
            except Exception as exc:
                self._load_error = f"Failed to initialize Faster-Whisper model: {exc}"
                logger.error(self._load_error)
                raise RuntimeError(self._load_error) from exc

    def transcribe_pcm(
        self,
        audio_float32: np.ndarray,
        language: Optional[str] = None,
        offset_seconds: float = 0.0,
        is_final: bool = True,
    ) -> Dict[str, Any]:
        """Transcribe a 16kHz mono float32 numpy array and return segments + detected language."""
        import time

        if audio_float32.size == 0:
            return {"segments": [], "language": language or "auto", "text": "", "inference_ms": 0}

        # Simple RMS energy gate to avoid Whisper hallucinating on pure silence
        rms = float(np.sqrt(np.mean(np.square(audio_float32))))
        if rms < 0.002:
            return {"segments": [], "language": language or "auto", "text": "", "inference_ms": 0}

        model = self._ensure_model()
        t0 = time.perf_counter()
        duration_sec = audio_float32.size / 16000.0
        beam = 2 if is_final else 1
        logger.info(
            "[Whisper] Processing audio window (duration=%.2fs, rms=%.4f, beam=%d, language=%s)",
            duration_sec,
            rms,
            beam,
            language or "auto",
        )

        lang_arg = None if (not language or language == "auto") else language
        segments_iter, info = model.transcribe(
            audio_float32,
            language=lang_arg,
            task="transcribe",
            beam_size=beam,
            best_of=1,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 350, "speech_pad_ms": 200},
            condition_on_previous_text=True,
            temperature=0.0,
        )
        segments_list = list(segments_iter)

        # Fallback without VAD if VAD filtered out quiet but audible speech
        if not segments_list and rms >= 0.004:
            logger.info("[Whisper] VAD returned 0 segments for audible audio; retrying without VAD.")
            segments_iter, info = model.transcribe(
                audio_float32,
                language=lang_arg,
                task="transcribe",
                beam_size=beam,
                best_of=1,
                vad_filter=False,
                condition_on_previous_text=True,
                temperature=0.0,
            )
            segments_list = list(segments_iter)

        inference_ms = round((time.perf_counter() - t0) * 1000, 1)

        detected_lang = getattr(info, "language", None) or (lang_arg or "auto")
        lang_prob = float(getattr(info, "language_probability", 0.0) or 0.0)
        parsed_segments: List[Dict[str, Any]] = []
        text_parts: List[str] = []

        for idx, seg in enumerate(segments_list):
            cleaned = seg.text.strip()
            if not cleaned:
                continue
            parsed_segments.append(
                {
                    "id": f"seg-{int((offset_seconds + seg.start) * 1000)}-{idx}",
                    "start": round(offset_seconds + float(seg.start), 2),
                    "end": round(offset_seconds + float(seg.end), 2),
                    "text": cleaned,
                    "language": detected_lang,
                }
            )
            text_parts.append(cleaned)

        transcript_text = " ".join(text_parts).strip()

        # If Auto Detect picked an unsupported language or produced unsupported scripts,
        # attempt a controlled re-transcription in English before rejecting.
        if lang_arg is None and (
            detected_lang not in ALLOWED_LANGUAGES or has_unsupported_script(transcript_text)
        ):
            logger.info(
                "[Whisper] Unsupported language/script detected (%s, prob=%.2f); retrying with 'en'.",
                detected_lang,
                lang_prob,
            )
            re_iter, re_info = model.transcribe(
                audio_float32,
                language="en",
                task="transcribe",
                beam_size=beam,
                best_of=1,
                vad_filter=True,
                vad_parameters={"min_silence_duration_ms": 350, "speech_pad_ms": 200},
                condition_on_previous_text=True,
                temperature=0.0,
            )
            re_list = list(re_iter)
            re_text = " ".join(s.text.strip() for s in re_list if s.text.strip()).strip()
            if re_text and not has_unsupported_script(re_text) and lang_prob >= 0.25:
                detected_lang = "en"
                transcript_text = re_text
                parsed_segments = [
                    {
                        "id": f"seg-{int((offset_seconds + s.start) * 1000)}-{i}",
                        "start": round(offset_seconds + float(s.start), 2),
                        "end": round(offset_seconds + float(s.end), 2),
                        "text": s.text.strip(),
                        "language": "en",
                    }
                    for i, s in enumerate(re_list)
                    if s.text.strip()
                ]
            else:
                logger.info("[Whisper] Rejecting unsupported/unclear speech (%s).", detected_lang)
                return {
                    "segments": [],
                    "language": "unsupported",
                    "detected_languages": [],
                    "text": "",
                    "inference_ms": inference_ms,
                    "unsupported_notice": UNSUPPORTED_MESSAGE,
                }

        detected_langs = detect_languages_in_text(transcript_text, detected_lang)
        combined_lang = "+".join(detected_langs) if detected_langs else (
            detected_lang if detected_lang in ALLOWED_LANGUAGES else "unsupported"
        )
        logger.info(
            "[Whisper] Detected language: %s | Inference: %.1fms | Transcription: %s",
            combined_lang,
            inference_ms,
            transcript_text,
        )
        return {
            "segments": parsed_segments,
            "language": combined_lang,
            "detected_languages": detected_langs,
            "text": transcript_text,
            "inference_ms": inference_ms,
        }


whisper_engine = WhisperEngine()
