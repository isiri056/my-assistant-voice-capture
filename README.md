# My Assistant — Voice Capture Studio

My Assistant is an intelligent voice capture and transcription studio that converts spoken conversations into searchable, editable text in English, Hindi and Kannada — including mixed-language conversations. Built with **React, Vite, TypeScript, Tailwind CSS, FastAPI, WebSockets, SQLAlchemy, and Faster-Whisper**.

It captures live microphone audio in the browser using the Web Audio API, streams 16 kHz mono PCM audio chunks over WebSockets to a FastAPI backend, transcribes speech in real time with Faster-Whisper (supporting English, Hindi, Kannada, code-switched speech, and auto-detection), and persists all transcriptions in PostgreSQL (with SQLite as a local development fallback).

---

## Key Features

- **Overview Dashboard**: Live database-backed metrics (total transcriptions, total recording time, words transcribed, languages detected) and recent recordings with search and language filtering.
- **Live Transcription Studio**: Browser Web Audio API microphone capture, animated real-time waveform, live timer, pause/resume/stop controls, progressive interim & finalized segments with timestamps, and multilingual/auto-detect support.
- **Transcription Editor**: Rename titles, edit recognized text, view word/character counts and timestamps, copy to clipboard, and export as `.txt` or `.srt` subtitles.
- **Transcription History (Full CRUD)**: Search by title or content, filter by language and date range, sort (newest, oldest, alphabetical), paginate, favorite/unfavorite, and delete with confirmation.
- **Favorites & Settings**: Dedicated favorites view, light/dark olive theme toggle, default language & auto-detect preferences, microphone device inspection, and bulk history clearing.

---

## Project Structure

```text
voxora/
  frontend/
    src/
      components/     # Reusable UI (Editor, Waveform, Logo, Modals, Skeletons)
      context/        # Theme, Settings, and Toast providers
      hooks/          # useLiveTranscription (Web Audio + WebSocket)
      layouts/        # Responsive Sidebar + Top Header layout
      pages/          # Overview, Live, History, Favorites, Detail, Settings
      services/       # REST API & WebSocket client
      types/          # TypeScript interfaces
      utils/          # Formatters, SRT generator, language map
  backend/
    app/
      api/            # FastAPI REST endpoints
      core/           # Settings & logging
      database/       # SQLAlchemy engine & session management
      models/         # Transcription ORM model
      schemas/        # Pydantic v2 request/response schemas
      services/       # CRUD & Faster-Whisper engine
      websocket/      # WS /ws/transcribe real-time handler
      main.py         # FastAPI application entrypoint
    tests/            # Pytest API & persistence tests
    requirements.txt
  .env.example
  .gitignore
  README.md
```

---

## Local Development Setup

### Prerequisites

- **Python 3.9+** (3.10+ recommended)
- **Node.js 18+** and **npm**
- **PostgreSQL** (optional for local dev; SQLite `voxora.db` is used automatically if `DATABASE_URL` is not set to PostgreSQL)

### 1. Backend Setup

```bash
cd voxora/backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell)**: `.\venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source venv/bin/activate`

Install dependencies and start the server:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The FastAPI interactive API docs will be available at `http://localhost:8000/docs`.

### 2. Frontend Setup

```bash
cd voxora/frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite automatically proxies `/api` and `/ws` requests to `http://127.0.0.1:8000`.

---

## Database Configuration

Copy `.env.example` to `voxora/backend/.env` and configure `DATABASE_URL`:

- **SQLite (Local Development Fallback)**:
  ```env
  DATABASE_URL=sqlite:///./voxora.db
  ```
- **PostgreSQL (Production / Local Postgres)**:
  ```env
  DATABASE_URL=postgresql://postgres:password@localhost:5432/voxora
  ```

Tables are initialized automatically on application startup via SQLAlchemy `Base.metadata.create_all`.

---

## Faster-Whisper Model Setup

Configure the speech recognition model via environment variables in `.env`:

```env
WHISPER_MODEL_SIZE=small
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

- On first transcription, `faster-whisper` downloads the selected CTranslate2 model from Hugging Face Hub and caches it locally.
- For slower CPU hardware, set `WHISPER_MODEL_SIZE=base` or `tiny` for lower latency.
- For NVIDIA GPU acceleration, set `WHISPER_DEVICE=cuda` and `WHISPER_COMPUTE_TYPE=float16`.

---

## API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API, database, and Faster-Whisper status |
| `GET` | `/api/transcriptions/stats` | Aggregated studio statistics |
| `POST` | `/api/transcriptions` | Create and save a transcription |
| `GET` | `/api/transcriptions` | List transcriptions with pagination, search, filter, sort |
| `GET` | `/api/transcriptions/search` | Search transcriptions by title and content |
| `GET` | `/api/transcriptions/{id}` | Retrieve a single transcription |
| `PUT` | `/api/transcriptions/{id}` | Update title, content, or metadata |
| `DELETE` | `/api/transcriptions/{id}` | Delete a transcription |
| `DELETE` | `/api/transcriptions` | Clear all transcription history |
| `PATCH` | `/api/transcriptions/{id}/favorite` | Toggle favorite status |
| `WS` | `/ws/transcribe` | Stream 16 kHz mono Int16 PCM audio and receive live segments |

---

## Running Tests

```bash
cd voxora/backend
.\venv\Scripts\pytest.exe tests -v
```

```bash
cd voxora/frontend
npm run build
```

---

## Deployment

### Database (Render PostgreSQL or Supabase)
1. Provision a PostgreSQL database on Render or Supabase.
2. Copy the connection string (`postgresql://...`).

### Backend (Render)
1. Create a new **Web Service** pointing to `voxora/backend`.
2. **Build Command**: `pip install -r requirements.txt`
3. **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set environment variables: `DATABASE_URL`, `CORS_ORIGINS` (your Vercel URL), `WHISPER_MODEL_SIZE=small`, `WHISPER_DEVICE=cpu`, `WHISPER_COMPUTE_TYPE=int8`.

### Frontend (Vercel)
1. Import the repository in Vercel with Root Directory set to `voxora/frontend`.
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. Set environment variables:
   - `VITE_API_URL=https://your-backend.onrender.com`
   - `VITE_WS_URL=wss://your-backend.onrender.com`
