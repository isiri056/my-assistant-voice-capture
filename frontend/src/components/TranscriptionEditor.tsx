import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Globe,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { Transcription } from '../types';
import {
  downloadTextFile,
  formatDateTime,
  formatDuration,
  generateSrtContent,
  getLanguageLabel,
} from '../utils/formatters';
import { useToast } from '../context/ToastContext';
import { ConfirmModal } from './ConfirmModal';

interface TranscriptionEditorProps {
  transcription: Transcription;
  onSave: (id: string, updates: { title: string; content: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
}

export const TranscriptionEditor: React.FC<TranscriptionEditorProps> = ({
  transcription,
  onSave,
  onDelete,
  onToggleFavorite,
}) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState(transcription.title);
  const [content, setContent] = useState(transcription.content);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const isDirty = title !== transcription.title || content !== transcription.content;

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const charCount = content.length;
  const hasSegments = Boolean(transcription.segments && transcription.segments.length > 0);

  const handleSave = async () => {
    if (!title.trim()) {
      showToast('Title cannot be empty.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave(transcription.id, { title: title.trim(), content });
      showToast('Changes saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      showToast('Copied transcription to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not access clipboard.', 'error');
    }
  };

  const handleDownloadTxt = () => {
    const safeName = (title.trim() || 'transcription').replace(/[^a-z0-9-_]+/gi, '_');
    downloadTextFile(`${safeName}.txt`, `${title}\n${'='.repeat(title.length)}\n\n${content}`);
    showToast('Downloaded TXT file.', 'success');
  };

  const handleDownloadSrt = () => {
    if (!transcription.segments || transcription.segments.length === 0) return;
    const safeName = (title.trim() || 'transcription').replace(/[^a-z0-9-_]+/gi, '_');
    const srt = generateSrtContent(transcription.segments);
    downloadTextFile(`${safeName}.srt`, srt);
    showToast('Downloaded SRT subtitle file.', 'success');
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(transcription.id);
      setConfirmOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete transcription.', 'error');
      setDeleting(false);
    }
  };

  return (
    <div className="surface-card p-6 sm:p-8 space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1 min-w-0">
          <label htmlFor="transcript-title-input" className="sr-only">
            Transcription title
          </label>
          <input
            id="transcript-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled transcription"
            className="w-full bg-transparent text-2xl font-serif font-medium text-[var(--text-primary)] border-b border-transparent focus:border-[#78845A] focus:outline-none pb-1 transition-colors"
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] font-medium">
              <Globe className="w-3.5 h-3.5 text-[#78845A]" />
              {getLanguageLabel(transcription.language)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(transcription.duration)}
            </span>
            <span>{wordCount} words</span>
            <span>{charCount} characters</span>
            <span>Updated {formatDateTime(transcription.updated_at)}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(transcription.id)}
            aria-label={transcription.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
              transcription.is_favorite
                ? 'bg-[#E7E4D8] border-[#78845A] text-[#24291E] dark:bg-[#2E3526] dark:text-[#ECE8DC]'
                : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                transcription.is_favorite ? 'fill-[#78845A] text-[#78845A]' : ''
              }`}
            />
            {transcription.is_favorite ? 'Favorited' : 'Favorite'}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#78845A]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy All'}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            TXT
          </button>

          {hasSegments && (
            <button
              type="button"
              onClick={handleDownloadSrt}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              SRT
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#78845A] hover:bg-[#67724C] text-white text-xs font-medium transition-colors disabled:opacity-45"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : isDirty ? 'Save Changes' : 'Saved'}
          </button>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            aria-label="Delete transcription"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editorial writing area */}
      <div>
        <label htmlFor="transcript-content-editor" className="sr-only">
          Transcription text
        </label>
        <textarea
          id="transcript-content-editor"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={12}
          placeholder="Transcription text will appear here..."
          className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)]/40 p-5 text-[15px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#78845A]/40 focus:border-[#78845A] resize-y transition-all"
        />
      </div>

      {/* Timestamped segments preview when available */}
      {hasSegments && (
        <div className="pt-4 border-t border-[var(--border-color)]">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-3">
            Timestamped Segments ({transcription.segments?.length})
          </h4>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {transcription.segments?.map((seg) => (
              <div
                key={seg.id}
                className="flex items-start gap-3 text-sm py-1.5 px-3 rounded-lg bg-[var(--bg-primary)]/50"
              >
                <span className="font-mono text-xs text-[#78845A] shrink-0 mt-0.5">
                  {formatDuration(seg.start)}
                </span>
                <span className="text-[var(--text-primary)] leading-relaxed">{seg.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete transcription?"
        description={`"${transcription.title}" will be permanently removed from your transcription history.`}
        confirmLabel="Delete"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
