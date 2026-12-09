import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SkeletonCard } from '../components/SkeletonCard';
import { TranscriptionEditor } from '../components/TranscriptionEditor';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Transcription } from '../types';

export const TranscriptionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [transcription, setTranscription] = useState<Transcription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getTranscription(id)
      .then((data) => {
        setTranscription(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Transcription not found.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !transcription) {
    return (
      <div className="surface-card p-10 text-center space-y-4">
        <h2 className="text-lg font-medium text-[var(--text-primary)]">
          {error || 'Transcription not found'}
        </h2>
        <Link
          to="/history"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#78845A] text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to History
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link
        to="/history"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Transcription History
      </Link>

      <TranscriptionEditor
        transcription={transcription}
        onSave={async (recordId, updates) => {
          const updated = await api.updateTranscription(recordId, updates);
          setTranscription(updated);
        }}
        onDelete={async (recordId) => {
          await api.deleteTranscription(recordId);
          showToast('Transcription deleted.', 'info');
          navigate('/history');
        }}
        onToggleFavorite={async (recordId) => {
          const updated = await api.toggleFavorite(recordId);
          setTranscription(updated);
        }}
      />
    </div>
  );
};
