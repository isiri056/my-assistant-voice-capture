import { useCallback, useEffect, useRef, useState } from 'react';
import { getWebSocketUrl } from '../services/api';
import { TranscriptSegment } from '../types';

export type RecordingState = 'idle' | 'connecting' | 'recording' | 'paused' | 'finalizing';
export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface UseLiveTranscriptionOptions {
  language: string;
  onError?: (message: string) => void;
}

const TARGET_SAMPLE_RATE = 16000;

function downsampleToInt16(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === TARGET_SAMPLE_RATE) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const newLength = Math.floor(input.length / ratio);
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? 0;
    const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

export function useLiveTranscription({ language, onError }: UseLiveTranscriptionOptions) {
  const [state, setState] = useState<RecordingState>('idle');
  const [micPermission, setMicPermission] = useState<MicPermissionState>('prompt');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [finalSegments, setFinalSegments] = useState<TranscriptSegment[]>([]);
  const [interimText, setInterimText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState<string>(language);
  const [detectedLanguages, setDetectedLanguages] = useState<string[]>([]);
  const [engineStatus, setEngineStatus] = useState<string>('Idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(new Array(32).fill(0.08));
  const [wsConnected, setWsConnected] = useState(false);
  const [chunksSent, setChunksSent] = useState(0);
  const [currentRms, setCurrentRms] = useState(0);
  const [backendChunksReceived, setBackendChunksReceived] = useState(0);
  const [interimCount, setInterimCount] = useState(0);
  const [avgInferenceMs, setAvgInferenceMs] = useState(0);
  const [lastLatencyMs, setLastLatencyMs] = useState(0);
  const inferenceSamplesRef = useRef<number[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const stateRef = useRef<RecordingState>('idle');
  const reconnectAttemptsRef = useRef(0);
  const languageRef = useRef(language);
  const stopResolverRef = useRef<(() => void) | null>(null);
  const finalSegmentsRef = useRef<TranscriptSegment[]>([]);
  const chunkCountRef = useRef(0);

  useEffect(() => {
    languageRef.current = language;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'config', language }));
    }
  }, [language]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicPermission('unsupported');
      return;
    }
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          setMicPermission(status.state as MicPermissionState);
          status.onchange = () => setMicPermission(status.state as MicPermissionState);
        })
        .catch(() => {
          // Permissions API may not support microphone query in all browsers
        });
    }
  }, []);

  const stopAudioPipeline = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setAudioLevels(new Array(32).fill(0.08));
  }, []);

  const startWaveformLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const tick = () => {
      if (stateRef.current === 'recording' && analyserRef.current) {
        analyserRef.current.getByteFrequencyData(dataArray);
        const bars = 32;
        const step = Math.max(1, Math.floor(bufferLength / bars));
        const nextLevels: number[] = [];
        for (let i = 0; i < bars; i++) {
          const val = dataArray[i * step] / 255;
          nextLevels.push(Math.max(0.08, Math.min(1, val * 1.35)));
        }
        setAudioLevels((prev) =>
          nextLevels.map((val, idx) => prev[idx] * 0.55 + val * 0.45)
        );
      } else {
        setAudioLevels(new Array(32).fill(0.08));
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, []);

  const connectWebSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(getWebSocketUrl(languageRef.current));
      ws.binaryType = 'arraybuffer';

      ws.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setWsConnected(true);
        setEngineStatus('Connected');
        console.debug('[Voxora WS] Connected:', ws.url);
        resolve(ws);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.debug('[Voxora WS] Received:', data.type, data);
          if (data.type === 'status') {
            if (data.status === 'ready') setEngineStatus('Listening');
            else if (data.status === 'processing') setEngineStatus('Transcribing...');
            else if (data.status === 'unsupported') {
              setEngineStatus('Unsupported / Unclear');
              setDetectedLanguage('unsupported');
              setInterimText('');
            } else if (data.status === 'completed') {
              setEngineStatus('Completed');
              if (stopResolverRef.current) {
                stopResolverRef.current();
                stopResolverRef.current = null;
              }
            }
          } else if (data.type === 'transcript') {
            setEngineStatus('Listening');
            if (typeof data.chunks_received === 'number') {
              setBackendChunksReceived(data.chunks_received);
            }
            if (typeof data.inference_ms === 'number') {
              setLastLatencyMs(data.inference_ms);
              inferenceSamplesRef.current = [...inferenceSamplesRef.current.slice(-19), data.inference_ms];
              const avg =
                inferenceSamplesRef.current.reduce((a, b) => a + b, 0) /
                inferenceSamplesRef.current.length;
              setAvgInferenceMs(Math.round(avg));
            }
            if (data.language && data.language !== 'auto') {
              setDetectedLanguage(data.language);
            }
            if (Array.isArray(data.detected_languages) && data.detected_languages.length > 0) {
              setDetectedLanguages(data.detected_languages);
            }
            const segs: TranscriptSegment[] = Array.isArray(data.segments) ? data.segments : [];
            if (data.is_final) {
              if (segs.length > 0) {
                finalSegmentsRef.current = [...finalSegmentsRef.current, ...segs];
                setFinalSegments(finalSegmentsRef.current);
              }
              setInterimText('');
            } else if (data.text || segs.length > 0) {
              setInterimCount((c) => c + 1);
              setInterimText(data.text || segs.map((s) => s.text).join(' '));
            }
          } else if (data.type === 'error') {
            const msg = data.message || 'Transcription engine error.';
            setErrorMessage(msg);
            setEngineStatus('Error');
            onError?.(msg);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setWsConnected(false);
        const msg = 'WebSocket connection error. Ensure the Voxora FastAPI backend is running.';
        setErrorMessage(msg);
        reject(new Error(msg));
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (stateRef.current === 'recording' && reconnectAttemptsRef.current < 2) {
          reconnectAttemptsRef.current += 1;
          setEngineStatus('Reconnecting...');
          window.setTimeout(() => {
            if (stateRef.current === 'recording') {
              connectWebSocket()
                .then((newWs) => {
                  wsRef.current = newWs;
                })
                .catch(() => {});
            }
          }, 1200);
        } else if (stopResolverRef.current) {
          stopResolverRef.current();
          stopResolverRef.current = null;
        }
      };
    });
  }, [onError]);

  const startRecording = useCallback(async () => {
    setErrorMessage(null);
    finalSegmentsRef.current = [];
    setFinalSegments([]);
    setInterimText('');
    setElapsedSeconds(0);
    setDetectedLanguages([]);
    chunkCountRef.current = 0;
    setChunksSent(0);
    setCurrentRms(0);
    setBackendChunksReceived(0);
    setInterimCount(0);
    setAvgInferenceMs(0);
    setLastLatencyMs(0);
    inferenceSamplesRef.current = [];
    setDetectedLanguage(languageRef.current);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'Your browser does not support Web Audio microphone capture.';
      setMicPermission('unsupported');
      setErrorMessage(msg);
      onError?.(msg);
      return;
    }

    setState('connecting');
    setEngineStatus('Requesting microphone...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      setMicPermission('granted');
      mediaStreamRef.current = stream;

      const ws = await connectWebSocket();
      wsRef.current = ws;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyserRef.current = analyser;

      // 4096 buffer gives smooth, low-overhead chunks (~85ms at 48kHz)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (stateRef.current !== 'recording') return;
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = downsampleToInt16(inputData, audioCtx.sampleRate);
        chunkCountRef.current += 1;
        setChunksSent(chunkCountRef.current);
        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < inputData.length; i++) {
          const v = inputData[i];
          sumSq += v * v;
          const abs = Math.abs(v);
          if (abs > peak) peak = abs;
        }
        const rms = Math.sqrt(sumSq / inputData.length);
        setCurrentRms(rms);
        if (chunkCountRef.current % 15 === 1) {
          console.debug(
            `[Voxora Audio] chunk=${chunkCountRef.current} samples=${pcm16.length} bytes=${pcm16.byteLength} nativeRate=${audioCtx.sampleRate} targetRate=${TARGET_SAMPLE_RATE} rms=${rms.toFixed(4)} peak=${peak.toFixed(4)}`
          );
        }
        socket.send(pcm16.buffer);
      };

      source.connect(analyser);
      analyser.connect(processor);
      processor.connect(audioCtx.destination);

      setState('recording');
      stateRef.current = 'recording';
      startWaveformLoop();

      timerRef.current = window.setInterval(() => {
        if (stateRef.current === 'recording') {
          setElapsedSeconds((prev) => prev + 1);
        }
      }, 1000);
    } catch (err) {
      stopAudioPipeline();
      setState('idle');
      stateRef.current = 'idle';
      if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        setMicPermission('denied');
        const msg = 'Microphone permission was denied. Please allow microphone access in your browser settings.';
        setErrorMessage(msg);
        onError?.(msg);
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to start recording.';
        setErrorMessage(msg);
        onError?.(msg);
      }
    }
  }, [connectWebSocket, onError, startWaveformLoop, stopAudioPipeline]);

  const pauseRecording = useCallback(() => {
    if (stateRef.current !== 'recording') return;
    setState('paused');
    stateRef.current = 'paused';
    setEngineStatus('Paused');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'flush' }));
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (stateRef.current !== 'paused') return;
    setState('recording');
    stateRef.current = 'recording';
    setEngineStatus('Listening');
  }, []);

  const stopRecording = useCallback(async (): Promise<{
    segments: TranscriptSegment[];
    text: string;
    duration: number;
    language: string;
    detectedLanguages: string[];
  }> => {
    setState('finalizing');
    stateRef.current = 'finalizing';
    setEngineStatus('Finalizing...');
    stopAudioPipeline();

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      await new Promise<void>((resolve) => {
        stopResolverRef.current = resolve;
        wsRef.current?.send(JSON.stringify({ type: 'stop' }));
        window.setTimeout(resolve, 15000);
      });
      wsRef.current.close();
      wsRef.current = null;
    }

    setWsConnected(false);
    setState('idle');
    stateRef.current = 'idle';
    setEngineStatus('Idle');

    const segments = finalSegmentsRef.current;
    const text = segments.map((s) => s.text).join(' ').trim();
    return {
      segments,
      text,
      duration: elapsedSeconds,
      language: detectedLanguage || languageRef.current,
      detectedLanguages,
    };
  }, [detectedLanguage, elapsedSeconds, stopAudioPipeline]);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      stopAudioPipeline();
    };
  }, [stopAudioPipeline]);

  const fullText = [
    finalSegments.map((s) => s.text).join(' ').trim(),
    interimText.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  return {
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
    diagnostics: {
      wsConnected,
      audioCaptureActive: state === 'recording',
      chunksSent,
      currentRms,
      backendChunksReceived,
      segmentsReceived: finalSegments.length,
      interimCount,
      avgInferenceMs,
      lastLatencyMs,
    },
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    clearError: () => setErrorMessage(null),
  };
}
