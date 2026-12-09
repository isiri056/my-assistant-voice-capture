import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Globe,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { AudioWaveform } from '../components/AudioWaveform';
import { LanguageSelector } from '../components/LanguageSelector';
import { TranscriptionEditor } from '../components/TranscriptionEditor';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { useLiveTranscription } from '../hooks/useLiveTranscription';
import { api } from '../services/api';
import { HealthResponse, Transcription } from '../types';
import { formatDuration, getLanguageLabel } from '../utils/formatters';

export const LiveTranscriptionPage: React.FC = () => {
  const { settings } = useSettings();
  const { showToast } = useToast();

  const [language, setLanguage] = useState<string>(
    settings.autoDetectLanguage ? 'auto' : settings.defaultLanguage
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [savedTranscription, setSavedTranscription] = useState<Transcription | null>(null);
  const [savingSession, setSavingSession] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);

  const {
    state,
    micPermission,
    elapsedSeconds,
    finalSegments,
    interimText,
    fullText,
    detectedLanguage,
    detectedLanguages,
    engineStatus,
    errorMessage,
    audioLevels,
    diagnostics,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    clearError,
  } = useLiveTranscription({
    language,
    onError: (msg) => showToast(msg, 'error'),
  });

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  const handleStopAndSave = async () => {
    const result = await stopRecording();
    const content = result.text.trim();
    if (!content) {
      showToast('No speech was recognized during this session.', 'info');
      return;
    }

    setSavingSession(true);
    try {
      const nowLabel = new Date().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const created = await api.createTranscription({
        title: `Session — ${nowLabel}`,
        content,
        language: result.language || language,
        duration: result.duration,
        status: 'completed',
        segments: result.segments,
        detected_languages: result.detectedLanguages,
      });
      setSavedTranscription(created);
      showToast('Transcription saved to your history.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save transcription.', 'error');
    } finally {
      setSavingSession(false);
    }
  };

  const handleNewSession = () => {
    setSavedTranscription(null);
    clearError();
  };

  if (savedTranscription) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Session Complete
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Review, edit, or export your transcription below.
            </p>
          </div>
          <button
            type="button"
            onClick={handleNewSession}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-xs font-medium transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Recording
          </button>
        </div>

        <TranscriptionEditor
          transcription={savedTranscription}
          onSave={async (id, updates) => {
            const updated = await api.updateTranscription(id, updates);
            setSavedTranscription(updated);
          }}
          onDelete={async (id) => {
            await api.deleteTranscription(id);
            setSavedTranscription(null);
            showToast('Transcription deleted.', 'info');
          }}
          onToggleFavorite={async (id) => {
            const updated = await api.toggleFavorite(id);
            setSavedTranscription(updated);
          }}
        />
      </div>
    );
  }

  const isRecordingOrPaused = state === 'recording' || state === 'paused';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Engine or Error Banner */}
      {(errorMessage || (health && !health.whisper_available)) && (
        <div
          role="alert"
          className="surface-card p-4 border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="text-sm text-red-900 dark:text-red-200 space-y-1">
            <p className="font-medium">
              {errorMessage || 'Faster-Whisper speech engine is not configured.'}
            </p>
            {health?.whisper_error && !errorMessage && (
              <p className="text-xs opacity-90">{health.whisper_error}</p>
            )}
          </div>
        </div>
      )}

      {/* Main Recording Studio Card */}
      <section className="surface-card p-6 sm:p-10 flex flex-col items-center text-center space-y-6">
        {/* Top status bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
                micPermission === 'granted'
                  ? 'bg-[#E7E4D8] text-[#24291E] dark:bg-[#2E3526] dark:text-[#ECE8DC]'
                  : micPermission === 'denied'
                  ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              {micPermission === 'denied' ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-[#78845A]" />
              )}
              Mic: {micPermission}
            </span>

            <span className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] text-[var(--text-secondary)] font-medium">
              {engineStatus}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#78845A]" />
            <label htmlFor="live-language-select" className="sr-only">
              Transcription language
            </label>
            <LanguageSelector
              id="live-language-select"
              value={language}
              onChange={setLanguage}
              disabled={state === 'connecting' || state === 'finalizing'}
            />
          </div>
        </div>

        {/* Center Microphone Button */}
        <div className="py-2 flex flex-col items-center space-y-4">
          <button
            type="button"
            onClick={() => {
              if (state === 'idle') startRecording();
              else if (state === 'recording') pauseRecording();
              else if (state === 'paused') resumeRecording();
            }}
            disabled={state === 'connecting' || state === 'finalizing' || savingSession}
            aria-label={
              state === 'idle'
                ? 'Start recording'
                : state === 'recording'
                ? 'Pause recording'
                : 'Resume recording'
            }
            className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-200 shadow-card focus:outline-none focus:ring-4 focus:ring-[#78845A]/30 ${
              state === 'recording'
                ? 'bg-[#24291E] text-white scale-105'
                : state === 'paused'
                ? 'bg-[#D9D0BD] text-[#24291E]'
                : 'bg-[#78845A] hover:bg-[#67724C] text-white'
            }`}
          >
            {state === 'recording' && (
              <span className="absolute inset-0 rounded-full border-2 border-[#78845A] animate-ping opacity-30" />
            )}
            <Mic className="w-9 h-9" />
          </button>

          {/* Timer */}
          <div className="font-mono text-3xl font-medium tracking-wider text-[var(--text-primary)]">
            {formatDuration(elapsedSeconds)}
          </div>

          {/* Animated Waveform */}
          <div className="w-full max-w-md">
            <AudioWaveform levels={audioLevels} isActive={state === 'recording'} />
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {state === 'idle' && (
            <button
              type="button"
              onClick={startRecording}
              disabled={savingSession}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-sm font-medium transition-colors"
            >
              <Mic className="w-4 h-4" />
              Start Recording
            </button>
          )}

          {state === 'recording' && (
            <button
              type="button"
              onClick={pauseRecording}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card)] text-[var(--text-primary)] text-sm font-medium transition-colors"
            >
              <Pause className="w-4 h-4" />
              Pause
            </button>
          )}

          {state === 'paused' && (
            <button
              type="button"
              onClick={resumeRecording}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-sm font-medium transition-colors"
            >
              <Play className="w-4 h-4" />
              Resume
            </button>
          )}

          {isRecordingOrPaused && (
            <button
              type="button"
              onClick={handleStopAndSave}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#24291E] hover:bg-[#303728] text-white text-sm font-medium transition-colors"
            >
              <Square className="w-4 h-4 fill-current" />
              Stop Recording
            </button>
          )}

          {(state === 'connecting' || state === 'finalizing' || savingSession) && (
            <span className="text-sm text-[var(--text-secondary)]">
              {state === 'connecting'
                ? 'Connecting to audio engine...'
                : savingSession
                ? 'Saving transcription...'
                : 'Finalizing segments...'}
            </span>
          )}
        </div>
      </section>

      {/* Connection Diagnostics Panel */}
      <section className="surface-card overflow-hidden">
        <button
          type="button"
          onClick={() => setDiagOpen((o) => !o)}
          aria-expanded={diagOpen}
          aria-label="Toggle connection diagnostics"
          className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <span>Connection Diagnostics</span>
          {diagOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {diagOpen && (
          <div className="px-5 pb-4 pt-1 border-t border-[var(--border-color)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[var(--text-secondary)] block">Microphone</span>
              <span className="font-medium text-[var(--text-primary)]">
                {micPermission === 'granted' ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Audio Capture</span>
              <span className="font-medium text-[var(--text-primary)]">
                {diagnostics.audioCaptureActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">WebSocket</span>
              <span className="font-medium text-[var(--text-primary)]">
                {diagnostics.wsConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Whisper Status</span>
              <span className="font-medium text-[var(--text-primary)]">{engineStatus}</span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Audio Chunks Sent</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.chunksSent}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Audio RMS Level</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.currentRms.toFixed(4)}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Backend Chunks</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.backendChunksReceived}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Final Segments</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.segmentsReceived}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Interim Updates</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.interimCount}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Avg Inference</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.avgInferenceMs} ms
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Last Latency</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {diagnostics.lastLatencyMs} ms
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Detected Language</span>
              <span className="font-medium text-[var(--text-primary)]">
                {getLanguageLabel(detectedLanguage)}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Live Progressive Transcript Output */}
      <section className="surface-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Live Transcript
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {detectedLanguages.length > 0 ? (
              detectedLanguages.map((code) => (
                <span
                  key={code}
                  className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium"
                >
                  {getLanguageLabel(code)}
                </span>
              ))
            ) : (
              detectedLanguage &&
              detectedLanguage !== 'auto' && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium">
                  {getLanguageLabel(detectedLanguage)}
                </span>
              )
            )}
          </div>
        </div>

        {!fullText ? (
          <p className="text-sm text-[var(--text-secondary)] italic py-6 text-center">
            {state === 'recording'
              ? 'Listening... Speak clearly in English, Hindi, Kannada, or mixed languages.'
              : 'Press Start Recording to begin real-time multilingual transcription.'}
          </p>
        ) : (
          <div className="space-y-3">
            {finalSegments.map((seg) => (
              <div key={seg.id} className="flex items-start gap-3 text-[15px] leading-relaxed">
                <span className="font-mono text-xs text-[#78845A] shrink-0 mt-1">
                  {formatDuration(seg.start)}
                </span>
                <span className="text-[var(--text-primary)]">{seg.text}</span>
              </div>
            ))}

            {interimText && (
              <div className="flex items-start gap-3 text-[15px] leading-relaxed text-[var(--text-secondary)] italic">
                <span className="font-mono text-xs shrink-0 mt-1">···</span>
                <span>{interimText}</span>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
