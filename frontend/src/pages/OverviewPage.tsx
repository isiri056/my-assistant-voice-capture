import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  FileText,
  Globe,
  Mic,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { api } from '../services/api';
import { Transcription, TranscriptionStats } from '../types';
import {
  formatDateTime,
  formatDuration,
  formatReadableDuration,
  getLanguageLabel,
  SUPPORTED_LANGUAGES,
} from '../utils/formatters';
import { SkeletonCard } from '../components/SkeletonCard';
import { useToast } from '../context/ToastContext';

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [stats, setStats] = useState<TranscriptionStats | null>(null);
  const [recent, setRecent] = useState<Transcription[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');

  const fetchOverview = async (searchQuery = search, lang = languageFilter) => {
    setLoading(true);
    try {
      const [statsRes, listRes] = await Promise.all([
        api.getStats(),
        api.listTranscriptions({
          page: 1,
          page_size: 6,
          search: searchQuery || undefined,
          language: lang !== 'all' ? lang : undefined,
        }),
      ]);
      setStats(statsRes);
      setRecent(listRes.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterChange = (nextSearch: string, nextLang: string) => {
    setSearch(nextSearch);
    setLanguageFilter(nextLang);
    fetchOverview(nextSearch, nextLang);
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="oat-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--bg-surface)] text-[#78845A] border border-[var(--border-color)]">
            <Sparkles className="w-3.5 h-3.5" />
            Voice Capture Studio
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[var(--text-primary)] tracking-tight">
            Your voice, captured intelligently.
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)]">
            My Assistant is an intelligent voice capture and transcription studio that converts spoken conversations into searchable, editable text in English, Hindi and Kannada — including mixed-language conversations.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/live')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-sm font-medium shadow-sm transition-all"
          >
            <Mic className="w-4 h-4" />
            Start New Transcription
          </button>
        </div>
      </section>

      {/* Statistics Cards */}
      <section aria-label="Transcription statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Total Transcriptions</span>
            <FileText className="w-4 h-4 text-[#78845A]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">
            {stats ? stats.total_transcriptions : '—'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Total Recording Time</span>
            <Clock className="w-4 h-4 text-[#78845A]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">
            {stats ? formatReadableDuration(stats.total_duration) : '—'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Words Transcribed</span>
            <Sparkles className="w-4 h-4 text-[#78845A]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">
            {stats ? stats.total_words.toLocaleString() : '—'}
          </p>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Languages Detected</span>
            <Globe className="w-4 h-4 text-[#78845A]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">
            {stats ? stats.languages_detected.length : '—'}
          </p>
          {stats && stats.languages_detected.length > 0 && (
            <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">
              {stats.languages_detected.map(getLanguageLabel).join(', ')}
            </p>
          )}
        </div>
      </section>

      {/* Recent Transcriptions */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Recent Transcriptions</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Your latest captured conversations and voice notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => handleFilterChange(e.target.value, languageFilter)}
                placeholder="Filter recent..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
              />
            </div>

            <select
              value={languageFilter}
              onChange={(e) => handleFilterChange(search, e.target.value)}
              aria-label="Filter by language"
              className="px-3 py-1.5 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
            >
              <option value="all">All Languages</option>
              {SUPPORTED_LANGUAGES.filter((l) => l.code !== 'auto').map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>

            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#78845A] hover:underline px-2 py-1.5"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : recent.length === 0 ? (
          <div className="surface-card p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--bg-card)] text-[#78845A] flex items-center justify-center mx-auto">
              <Mic className="w-6 h-6" />
            </div>
            <h3 className="text-base font-medium text-[var(--text-primary)]">
              No transcriptions yet
            </h3>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              Start a live recording session to capture speech in English, Hindi, Kannada, or mixed languages.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/live')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-sm font-medium transition-colors"
              >
                <Mic className="w-4 h-4" />
                Start Recording
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recent.map((item) => (
              <Link
                key={item.id}
                to={`/transcriptions/${item.id}`}
                className="surface-card p-5 flex flex-col justify-between hover:border-[#78845A] transition-all group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-sm text-[var(--text-primary)] group-hover:text-[#78845A] transition-colors line-clamp-1">
                      {item.title}
                    </h3>
                    {item.is_favorite && (
                      <Star className="w-3.5 h-3.5 fill-[#78845A] text-[#78845A] shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="mt-2 text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {item.content || 'No speech text captured.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium">
                      {getLanguageLabel(item.language)}
                    </span>
                    <span>{formatDuration(item.duration)}</span>
                  </div>
                  <span className="capitalize">{item.status}</span>
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  {formatDateTime(item.created_at)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
