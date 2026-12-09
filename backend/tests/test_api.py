from __future__ import annotations

import os
import sys
from pathlib import Path

# Ensure backend app is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

# Use an isolated SQLite test database before importing app
TEST_DB_PATH = BACKEND_DIR / "test_voxora.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH}"

import pytest
from fastapi.testclient import TestClient

from app.database.session import engine, init_db
from app.main import app


@pytest.fixture(scope="module")
def client() -> TestClient:
    init_db()
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert "whisper_available" in data
    assert "whisper_model" in data
    assert "whisper_device" in data
    assert data["supported_languages"] == ["en", "hi", "kn", "auto"]


def test_create_and_retrieve_transcription(client: TestClient) -> None:
    payload = {
        "title": "Multilingual Standup",
        "content": "Hello everyone, आज हम artificial intelligence के बारे में discuss करेंगे.",
        "language": "hi",
        "duration": 42.5,
        "status": "completed",
        "segments": [
            {
                "id": "seg-1",
                "start": 0.0,
                "end": 4.2,
                "text": "Hello everyone, आज हम artificial intelligence के बारे में discuss करेंगे.",
                "language": "hi",
                "is_final": True,
            }
        ],
    }
    create_res = client.post("/api/transcriptions", json=payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["id"]
    assert created["title"] == "Multilingual Standup"
    assert created["word_count"] == 11
    assert created["is_favorite"] is False
    assert len(created["segments"]) == 1

    # Retrieve by ID (verifies database persistence)
    get_res = client.get(f"/api/transcriptions/{created['id']}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["id"] == created["id"]
    assert fetched["content"] == payload["content"]


def test_update_transcription(client: TestClient) -> None:
    create_res = client.post(
        "/api/transcriptions",
        json={
            "title": "Draft Note",
            "content": "Initial content here",
            "language": "en",
            "duration": 10.0,
        },
    )
    record_id = create_res.json()["id"]

    update_res = client.put(
        f"/api/transcriptions/{record_id}",
        json={"title": "Updated Note", "content": "Updated content with more words now"},
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["title"] == "Updated Note"
    assert updated["word_count"] == 6


def test_favorite_and_search_and_stats(client: TestClient) -> None:
    create_res = client.post(
        "/api/transcriptions",
        json={
            "title": "Kannada Interview",
            "content": "ನಮಸ್ಕಾರ, ಇಂದು ನಾವು ಪ್ರಾಜೆಕ್ಟ್ ಬಗ್ಗೆ ಮಾತನಾಡುತ್ತೇವೆ.",
            "language": "kn",
            "duration": 25.0,
        },
    )
    record_id = create_res.json()["id"]

    fav_res = client.patch(f"/api/transcriptions/{record_id}/favorite")
    assert fav_res.status_code == 200
    assert fav_res.json()["is_favorite"] is True

    # Search endpoint
    search_res = client.get("/api/transcriptions/search", params={"q": "Kannada"})
    assert search_res.status_code == 200
    results = search_res.json()
    assert any(item["id"] == record_id for item in results)

    # Stats endpoint
    stats_res = client.get("/api/transcriptions/stats")
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_transcriptions"] >= 3
    assert "kn" in stats["languages_detected"]


def test_delete_transcription(client: TestClient) -> None:
    create_res = client.post(
        "/api/transcriptions",
        json={
            "title": "To Be Deleted",
            "content": "Temporary text",
            "language": "en",
            "duration": 5.0,
        },
    )
    record_id = create_res.json()["id"]

    del_res = client.delete(f"/api/transcriptions/{record_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True

    get_res = client.get(f"/api/transcriptions/{record_id}")
    assert get_res.status_code == 404


def test_invalid_requests(client: TestClient) -> None:
    # Missing required title
    bad_create = client.post("/api/transcriptions", json={"content": "No title"})
    assert bad_create.status_code == 422

    # Non-existent ID
    not_found = client.get("/api/transcriptions/non-existent-id-123")
    assert not_found.status_code == 404

    # Invalid status value
    bad_status = client.post(
        "/api/transcriptions",
        json={"title": "Bad Status", "content": "Test", "status": "unknown_state"},
    )
    assert bad_status.status_code == 422

    # Non-existent favorite toggle
    fav_not_found = client.patch("/api/transcriptions/non-existent-id-123/favorite")
    assert fav_not_found.status_code == 404


def test_list_transcriptions_filtering(client: TestClient) -> None:
    client.post(
        "/api/transcriptions",
        json={"title": "Unique Filter Alpha", "content": "Testing q param", "language": "en", "duration": 5.0},
    )
    res_q = client.get("/api/transcriptions", params={"q": "Unique Filter Alpha", "language": "en"})
    assert res_q.status_code == 200
    data_q = res_q.json()
    assert data_q["total"] >= 1
    assert any(item["title"] == "Unique Filter Alpha" for item in data_q["items"])

    res_search = client.get("/api/transcriptions", params={"search": "Unique Filter Alpha"})
    assert res_search.status_code == 200
    assert res_search.json()["total"] >= 1
