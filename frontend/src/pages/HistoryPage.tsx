import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  History as HistoryIcon,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { SkeletonCard } from '../components/SkeletonCard';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Transcription } from '../types';
import {
  formatDateTime,
  formatDuration,
  getLanguageLabel,
  SUPPORTED_LANGUAGES,
} from '../utils/formatters';

export const HistoryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [items, setItems] = useState<Transcription[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [language, setLanguage] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'alphabetical'>('newest');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Transcription | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchHistory = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await api.listTranscriptions({
        page: targetPage,
        page_size: 9,
        search: search.trim() || undefined,
        language: language !== 'all' ? language : undefined,
        sort_by: sortBy,
        date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        date_to: dateTo ? new Date(`${dateTo}T23:59:59`).toISOString() : undefined,
      });
      setItems(res.items);
      setTotalPages(res.total_pages);
      setTotal(res.total);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load history.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    if (paramSearch !== search) {
      setSearch(paramSearch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    fetchHistory(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, language, sortBy, dateFrom, dateTo]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    if (search.trim()) {
      setSearchParams({ search: search.trim() });
    } else {
      setSearchParams({});
    }
    fetchHistory(1);
  };

  const handleToggleFavorite = async (id: string) => {
    try {
      const updated = await api.toggleFavorite(id);
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update favorite.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteTranscription(deleteTarget.id);
      showToast('Transcription deleted.', 'info');
      setDeleteTarget(null);
      fetchHistory(page);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete transcription.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-medium text-[var(--text-primary)]">
            Transcription History
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {total} {total === 1 ? 'record' : 'records'} stored in your workspace
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="surface-card p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or transcript content..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/40 text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={language}
            onChange={(e) => {
              setPage(1);
              setLanguage(e.target.value);
            }}
            aria-label="Filter by language"
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          >
            <option value="all">All Languages</option>
            {SUPPORTED_LANGUAGES.filter((l) => l.code !== 'auto').map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setPage(1);
              setSortBy(e.target.value as 'newest' | 'oldest' | 'alphabetical');
            }}
            aria-label="Sort transcriptions"
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="alphabetical">Alphabetical (A–Z)</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setPage(1);
              setDateFrom(e.target.value);
            }}
            aria-label="From date"
            className="px-2.5 py-1.5 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setPage(1);
              setDateTo(e.target.value);
            }}
            aria-label="To date"
            className="px-2.5 py-1.5 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          />
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-3">
          <HistoryIcon className="w-8 h-8 text-[var(--text-secondary)] mx-auto" />
          <h3 className="text-base font-medium text-[var(--text-primary)]">
            No matching transcriptions found
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Try adjusting your search terms or date filters, or record a new session.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="surface-card p-5 flex flex-col justify-between hover:border-[#78845A] transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/transcriptions/${item.id}`}
                    className="font-medium text-sm text-[var(--text-primary)] hover:text-[#78845A] transition-colors line-clamp-1"
                  >
                    {item.title}
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(item.id)}
                      aria-label="Toggle favorite"
                      className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[#78845A]"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          item.is_favorite ? 'fill-[#78845A] text-[#78845A]' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label="Delete transcription"
                      className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <Link to={`/transcriptions/${item.id}`} className="block mt-2">
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                    {item.content || 'No speech text captured.'}
                  </p>
                </Link>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.detected_languages && item.detected_languages.length > 0 ? (
                    item.detected_languages.map((code) => (
                      <span
                        key={code}
                        className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium"
                      >
                        {getLanguageLabel(code)}
                      </span>
                    ))
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium">
                      {getLanguageLabel(item.language)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDuration(item.duration)}
                  </span>
                </div>
                <span>{item.word_count} words</span>
              </div>
              <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                {formatDateTime(item.created_at)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs font-medium disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-xs text-[var(--text-secondary)]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-xs font-medium disabled:opacity-40"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete transcription?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be permanently deleted from the database.`
            : ''
        }
        confirmLabel="Delete"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
