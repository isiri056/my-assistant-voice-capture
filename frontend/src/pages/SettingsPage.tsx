import React, { useEffect, useState } from 'react';
import { Mic, Moon, Sun, Trash2, User } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { LanguageSelector } from '../components/LanguageSelector';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { HealthResponse } from '../types';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings } = useSettings();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    api
      .health()
      .then((res) => {
        setHealth(res);
        setHealthError(false);
      })
      .catch(() => {
        setHealth(null);
        setHealthError(true);
      });

    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          setMicDevices(devices.filter((d) => d.kind === 'audioinput'));
        })
        .catch(() => {});
    }
  }, []);

  const handleClearHistory = async () => {
    setClearing(true);
    try {
      const res = await api.clearAllTranscriptions();
      showToast(`Cleared ${res.deleted_count} transcription(s) from history.`, 'info');
      setClearModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear history.', 'error');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-medium text-[var(--text-primary)]">Settings</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Configure language preferences, audio processing, theme, and workspace data.
        </p>
      </div>

      {/* Language & Audio */}
      <section className="surface-card p-6 space-y-5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Transcription &amp; Language
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Auto-detect language</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Automatically identify spoken and code-switched languages (e.g., Hindi + English).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Toggle auto-detect language"
            aria-checked={settings.autoDetectLanguage}
            onClick={() => updateSettings({ autoDetectLanguage: !settings.autoDetectLanguage })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.autoDetectLanguage ? 'bg-[#78845A]' : 'bg-[var(--bg-oat)]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.autoDetectLanguage ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[var(--border-color)]">
          <div>
            <label htmlFor="default-lang-select" className="text-sm font-medium text-[var(--text-primary)]">
              Default transcription language
            </label>
            <p className="text-xs text-[var(--text-secondary)]">
              Used when auto-detect is disabled.
            </p>
          </div>
          <LanguageSelector
            id="default-lang-select"
            value={settings.defaultLanguage}
            onChange={(code) => updateSettings({ defaultLanguage: code })}
          />
        </div>
      </section>

      {/* Theme Preference */}
      <section className="surface-card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance</h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-medium transition-colors ${
              theme === 'light'
                ? 'border-[#78845A] bg-[#E7E4D8] text-[#24291E]'
                : 'border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
          >
            <Sun className="w-4 h-4" />
            Light Alabaster
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-medium transition-colors ${
              theme === 'dark'
                ? 'border-[#78845A] bg-[#2E3526] text-[#ECE8DC]'
                : 'border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark Olive
          </button>
        </div>
      </section>

      {/* Microphone & Audio Processing Info */}
      <section className="surface-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#78845A]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Microphone &amp; Audio Engine
            </h2>
          </div>
          <span
            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
              health
                ? 'bg-[#E7E4D8] text-[#24291E] dark:bg-[#2E3526] dark:text-[#ECE8DC]'
                : healthError
                ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            {health ? 'Backend Online' : healthError ? 'Backend Offline' : 'Checking...'}
          </span>
        </div>

        {healthError && (
          <p className="text-xs text-red-600 dark:text-red-400">
            Unable to reach the FastAPI backend. Ensure the server is running on port 8000.
          </p>
        )}

        <div className="space-y-2 text-xs text-[var(--text-secondary)]">
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span>Whisper Model</span>
            <span className="font-medium text-[var(--text-primary)]">
              {health
                ? `${health.whisper_model} (${health.whisper_available ? 'Ready' : 'Unavailable'})`
                : healthError
                ? 'Unavailable'
                : 'Checking...'}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span>Compute Device</span>
            <span className="font-medium uppercase text-[var(--text-primary)]">
              {health?.whisper_device || '—'}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span>Supported Languages</span>
            <span className="font-medium text-[var(--text-primary)]">
              {health?.supported_languages ? health.supported_languages.join(', ') : 'en, hi, kn, auto'}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-[var(--border-color)]">
            <span>Sample Rate / Format</span>
            <span className="font-medium text-[var(--text-primary)]">16 kHz Mono PCM (Web Audio API)</span>
          </div>
          <div className="flex justify-between py-1">
            <span>Detected Audio Inputs</span>
            <span className="font-medium text-[var(--text-primary)]">
              {micDevices.length > 0
                ? micDevices.map((d, i) => d.label || `Microphone ${i + 1}`).join(', ')
                : 'Grant mic permission in Live Studio to list devices'}
            </span>
          </div>
        </div>
      </section>

      {/* Account Info */}
      <section className="surface-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-[#78845A]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Account Information</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="user-name-input" className="block text-xs text-[var(--text-secondary)] mb-1">
              Display Name
            </label>
            <input
              id="user-name-input"
              type="text"
              value={settings.userName}
              onChange={(e) => updateSettings({ userName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
            />
          </div>
          <div>
            <label htmlFor="user-email-input" className="block text-xs text-[var(--text-secondary)] mb-1">
              Email
            </label>
            <input
              id="user-email-input"
              type="email"
              value={settings.userEmail}
              onChange={(e) => updateSettings({ userEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
            />
          </div>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="surface-card p-6 border-red-200 dark:border-red-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-red-700 dark:text-red-400">
            Clear Transcription History
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Permanently remove all saved transcriptions from the database.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setClearModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear All History
        </button>
      </section>

      <ConfirmModal
        isOpen={clearModalOpen}
        title="Clear all transcription history?"
        description="This action permanently deletes every transcription record from the database and cannot be undone."
        confirmLabel="Clear Everything"
        isLoading={clearing}
        onConfirm={handleClearHistory}
        onCancel={() => setClearModalOpen(false)}
      />
    </div>
  );
};
