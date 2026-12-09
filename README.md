# My Assistant — Voice Capture Studio

My Assistant is an intelligent voice capture and transcription studio that converts spoken conversations into searchable, editable text in **English**, **Kannada (ಕನ್ನಡ)**, and **Hindi (हिन्दी)** — including mixed-language conversations.

---

## Key Features

- **Immersive AI Voice Orb Welcome Screen**: Interactive 3D-style luminous plasma orb with `idle`, `listening`, `processing`, and `responding` states.
- **Real-Time Multilingual Transcription**: Browser Web Audio API microphone capture streaming 16 kHz mono Int16 PCM chunks over WebSockets to Faster-Whisper.
- **Mixed-Language Detection**: Script- and context-aware detection for English, Kannada, Hindi, and Romanized Hindi, displayed as live language badges.
- **Live Waveform & Diagnostics**: Real-time amplitude waveform, recording timer, pause/resume/stop controls, and connection diagnostics.
- **Transcription Editor & Export**: Rename titles, edit recognized text, inspect timestamped segments, copy to clipboard, and export as `.txt` or `.srt`.
- **History, Favorites & Settings**: Search, language/date filtering, sorting, pagination, favorites pinning, and light/dark olive theme switching.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Web Audio API, WebSockets |
| **Backend** | Python 3.9+, FastAPI, Uvicorn, WebSockets, Faster-Whisper, SQLAlchemy, Pydantic |
| **Database** | SQLite (local development fallback), PostgreSQL (production) |

---

## Project Structure

```text
voxora/
  backend/
    app/
      api/            # FastAPI REST endpoints
      core/           # Settings & logging configuration
      database/       # SQLAlchemy engine, session & migrations
      models/         # Transcription ORM model
      schemas/        # Pydantic v2 request/response schemas
      services/       # CRUD & Faster-Whisper engine
      websocket/      # WS /ws/transcribe real-time handler
      main.py         # FastAPI application entrypoint
    tests/            # Pytest API & persistence tests
    requirements.txt
  frontend/
    src/
      components/     # VoiceOrb, LanguageSelector, TranscriptionEditor, AudioWaveform
      context/        # Theme, Settings, and Toast providers
      hooks/          # useLiveTranscription (Web Audio + WebSocket)
      layouts/        # Responsive Sidebar + Top Header layout
      pages/          # Welcome, Overview, Live, History, Favorites, Detail, Settings
      services/       # REST API & WebSocket client
      types/          # TypeScript interfaces
      utils/          # Formatters, SRT generator, language helpers
    package.json
  docs/
    architecture.md   # Audio pipeline, REST API & WebSocket protocol reference
  .env.example
  .gitignore
  README.md
```

---

## Local Setup & Running Instructions

### 1. Environment Configuration

Copy `.env.example` to `voxora/backend/.env` and adjust values as needed:

```bash
cp .env.example backend/.env
```

### 2. Backend Setup

```bash
cd voxora/backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell)**: `.\venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source venv/bin/activate`

Install dependencies and start FastAPI:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API docs are available at `http://localhost:8000/docs`.

### 3. Frontend Setup

```bash
cd voxora/frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/ws` requests to `http://127.0.0.1:8000`.

---

## Testing Instructions

### Backend Tests (`pytest`)

```bash
cd voxora/backend
pytest tests -v
```

### Frontend TypeScript & Production Build

```bash
cd voxora/frontend
npx tsc --noEmit
npm run build
```
