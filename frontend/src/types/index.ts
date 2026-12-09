export type RecordingStatus = 'recording' | 'paused' | 'completed' | 'failed';

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  language?: string;
  is_final: boolean;
}

export interface Transcription {
  id: string;
  title: string;
  content: string;
  language: string;
  duration: number;
  word_count: number;
  status: RecordingStatus;
  is_favorite: boolean;
  segments?: TranscriptSegment[];
  detected_languages?: string[];
  created_at: string;
  updated_at: string;
}

export interface TranscriptionStats {
  total_transcriptions: number;
  total_duration: number;
  total_words: number;
  languages_detected: string[];
}

export interface PaginatedTranscriptions {
  items: Transcription[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AppSettings {
  defaultLanguage: string;
  autoDetectLanguage: boolean;
  chunkDurationMs: number;
  overlapMs: number;
  whisperModelHint: string;
  userName: string;
  userEmail: string;
}

export interface HealthResponse {
  status: string;
  database: string;
  whisper_available: boolean;
  whisper_model: string;
  whisper_device?: string;
  supported_languages?: string[];
  whisper_error?: string | null;
}
