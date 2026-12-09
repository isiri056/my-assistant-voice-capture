from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router
from app.core.config import logger, settings
from app.database.session import init_db
from app.websocket.transcribe import ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing Voxora database...")
    init_db()
    logger.info("Voxora backend ready.")
    yield
    logger.info("Shutting down Voxora backend.")


app = FastAPI(
    title="Voxora API",
    description="Real-Time Multilingual Transcription Studio API powered by FastAPI and Faster-Whisper",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(ws_router)
