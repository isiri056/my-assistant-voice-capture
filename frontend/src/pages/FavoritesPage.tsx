import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Search, Star } from 'lucide-react';
import { SkeletonCard } from '../components/SkeletonCard';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Transcription } from '../types';
import { formatDateTime, formatDuration, getLanguageLabel } from '../utils/formatters';

export const FavoritesPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<Transcription[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchFavorites = async (query = search) => {
    setLoading(true);
    try {
      const res = await api.listTranscriptions({
        page: 1,
        page_size: 50,
        favorites_only: true,
        search: query.trim() || undefined,
      });
      setItems(res.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load favorites.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUnfavorite = async (id: string) => {
    try {
      await api.toggleFavorite(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast('Removed from favorites.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update favorite.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-medium text-[var(--text-primary)]">Favorites</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Starred transcriptions pinned for quick reference.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              fetchFavorites(e.target.value);
            }}
            placeholder="Search favorites..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-[#78845A]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card p-12 text-center space-y-3">
          <Star className="w-8 h-8 text-[#78845A] mx-auto" />
          <h3 className="text-base font-medium text-[var(--text-primary)]">No favorite transcriptions</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Star any transcription from your History or Editor to keep it pinned here.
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
                  <button
                    type="button"
                    onClick={() => handleUnfavorite(item.id)}
                    aria-label="Remove from favorites"
                    className="p-1 rounded-lg text-[#78845A] hover:opacity-75"
                  >
                    <Star className="w-4 h-4 fill-[#78845A]" />
                  </button>
                </div>

                <Link to={`/transcriptions/${item.id}`} className="block mt-2">
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                    {item.content || 'No speech text captured.'}
                  </p>
                </Link>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium">
                    {getLanguageLabel(item.language)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDuration(item.duration)}
                  </span>
                </div>
                <span>{formatDateTime(item.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
