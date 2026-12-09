import {
  HealthResponse,
  PaginatedTranscriptions,
  TranscriptSegment,
  Transcription,
  TranscriptionStats,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.detail) {
        detail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export function getWebSocketUrl(language: string): string {
  const explicitWs = import.meta.env.VITE_WS_URL as string | undefined;
  if (explicitWs) {
    return `${explicitWs.replace(/\/$/, '')}/ws/transcribe?language=${encodeURIComponent(language)}`;
  }
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (apiUrl) {
    const derivedWs = apiUrl.replace(/\/$/, '').replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
    return `${derivedWs}/ws/transcribe?language=${encodeURIComponent(language)}`;
  }
  return `ws://localhost:8000/ws/transcribe?language=${encodeURIComponent(language)}`;
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),

  getStats: () => request<TranscriptionStats>('/api/transcriptions/stats'),

  listTranscriptions: (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    language?: string;
    date_from?: string;
    date_to?: string;
    sort_by?: 'newest' | 'oldest' | 'alphabetical';
    favorites_only?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.page_size) query.set('page_size', String(params.page_size));
    if (params?.search) query.set('search', params.search);
    if (params?.language && params.language !== 'all') query.set('language', params.language);
    if (params?.date_from) query.set('date_from', params.date_from);
    if (params?.date_to) query.set('date_to', params.date_to);
    if (params?.sort_by) query.set('sort_by', params.sort_by);
    if (params?.favorites_only) query.set('favorites_only', 'true');
    const qs = query.toString();
    return request<PaginatedTranscriptions>(`/api/transcriptions${qs ? `?${qs}` : ''}`);
  },

  searchTranscriptions: (q: string, language?: string) => {
    const query = new URLSearchParams({ q });
    if (language && language !== 'all') query.set('language', language);
    return request<Transcription[]>(`/api/transcriptions/search?${query.toString()}`);
  },

  getTranscription: (id: string) => request<Transcription>(`/api/transcriptions/${id}`),

  createTranscription: (payload: {
    title: string;
    content: string;
    language: string;
    duration: number;
    status?: 'recording' | 'paused' | 'completed' | 'failed';
    is_favorite?: boolean;
    segments?: TranscriptSegment[];
    detected_languages?: string[];
  }) =>
    request<Transcription>('/api/transcriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTranscription: (
    id: string,
    payload: {
      title?: string;
      content?: string;
      language?: string;
      duration?: number;
      status?: 'recording' | 'paused' | 'completed' | 'failed';
      is_favorite?: boolean;
      segments?: TranscriptSegment[];
      detected_languages?: string[];
    }
  ) =>
    request<Transcription>(`/api/transcriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTranscription: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/transcriptions/${id}`, {
      method: 'DELETE',
    }),

  clearAllTranscriptions: () =>
    request<{ deleted_count: number }>('/api/transcriptions', {
      method: 'DELETE',
    }),

  toggleFavorite: (id: string) =>
    request<Transcription>(`/api/transcriptions/${id}/favorite`, {
      method: 'PATCH',
    }),
};
