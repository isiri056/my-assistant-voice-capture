from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient

from app.main import app
from app.websocket.transcribe import normalize_language


def test_normalize_language() -> None:
    assert normalize_language("en") == "en"
    assert normalize_language("hi") == "hi"
    assert normalize_language("kn") == "kn"
    assert normalize_language("auto") == "auto"
    assert normalize_language("  EN ") == "en"
    assert normalize_language("fr") == "auto"
    assert normalize_language("") == "auto"
    assert normalize_language(None) == "auto"


def test_websocket_resilience_and_config() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/transcribe?language=en") as ws:
        ready_msg = ws.receive_json()
        assert ready_msg["type"] == "status"
        assert ready_msg["status"] == "ready"

        # Malformed JSON should return INVALID_JSON without closing socket
        ws.send_text("{bad json")
        err_msg = ws.receive_json()
        assert err_msg["type"] == "error"
        assert err_msg["code"] == "INVALID_JSON"

        # Valid config update
        ws.send_json({"type": "config", "language": "kn"})
        cfg_msg = ws.receive_json()
        assert cfg_msg["type"] == "status"
        assert cfg_msg["status"] == "configured"
        assert cfg_msg["language"] == "kn"

        # Odd-byte binary PCM chunk should not crash the worker
        ws.send_bytes(b"\x01\x02\x03")
        ws.send_json({"type": "config", "language": "auto"})
        cfg_msg_2 = ws.receive_json()
        assert cfg_msg_2["status"] == "configured"
        assert cfg_msg_2["language"] == "auto"
