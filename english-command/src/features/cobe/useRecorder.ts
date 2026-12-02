import { useCallback, useEffect, useRef, useState } from 'react';
import { EMBEDDED } from '../../lib/env';

export type RecorderError = 'unsupported' | 'denied' | 'no-device' | 'insecure' | 'failed';

export const RECORDER_ERRORS: Record<RecorderError, string> = {
  unsupported: 'הדפדפן הזה אינו תומך בהקלטת שמע. אפשר להתאמן עם הטיימר בלבד, או לפתוח את האפליקציה ב-Chrome עדכני.',
  denied: 'הגישה למיקרופון נחסמה. כדי לאפשר: לחצו על סמל המנעול בשורת הכתובת ← הרשאות ← מיקרופון ← אפשר, ואז נסו שוב.',
  'no-device': 'לא נמצא מיקרופון במכשיר.',
  insecure: 'הקלטה זמינה רק בחיבור מאובטח (https) או ב-localhost.',
  failed: 'ההקלטה נכשלה. אפשר לנסות שוב או להמשיך עם הטיימר בלבד.',
};

export function recorderSupported(): boolean {
  return !EMBEDDED && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined';
}

/** Records microphone audio in memory. Audio is never uploaded or persisted. */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<RecorderError | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);

  const cleanup = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!window.isSecureContext) {
      setError('insecure');
      return false;
    }
    if (!recorderSupported()) {
      setError('unsupported');
      return false;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const r = new MediaRecorder(s);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      r.onstop = () => {
        const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' });
        setAudioUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        cleanup();
      };
      r.start();
      rec.current = r;
      setRecording(true);
      return true;
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' ? 'no-device' : 'failed');
      cleanup();
      return false;
    }
  }, []);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
    rec.current = null;
    setRecording(false);
  }, []);

  const reset = useCallback(() => {
    setAudioUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setError(null);
  }, []);

  useEffect(
    () => () => {
      if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
      cleanup();
    },
    [],
  );

  return { recording, audioUrl, error, start, stop, reset };
}

// ---- Optional browser speech-to-text ----

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSR(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function transcriptionSupported(): boolean {
  return !EMBEDDED && getSR() !== null;
}

/** Browser speech recognition. Accuracy varies; some browsers send audio to an online service. */
export function useTranscriber() {
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const sr = useRef<SpeechRecognitionLike | null>(null);
  const active = useRef(false);

  const start = useCallback(() => {
    const SR = getSR();
    if (!SR) return;
    setText('');
    setInterim('');
    setError(null);
    const r = new SR();
    r.lang = 'en-US';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fin = '';
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) fin += res[0].transcript + ' ';
        else inter += res[0].transcript;
      }
      if (fin) setText((t) => (t + fin).replace(/\s+/g, ' '));
      setInterim(inter);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed') setError('אין הרשאה לזיהוי דיבור.');
      else if (e.error === 'network') setError('זיהוי הדיבור בדפדפן זה דורש חיבור לאינטרנט.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setError('זיהוי הדיבור הופסק.');
    };
    r.onend = () => {
      // Chrome stops after silences; restart while the session is active.
      if (active.current) {
        try {
          r.start();
        } catch {
          /* ignore */
        }
      }
    };
    active.current = true;
    try {
      r.start();
      sr.current = r;
    } catch {
      setError('לא ניתן להפעיל זיהוי דיבור.');
    }
  }, []);

  const stop = useCallback(() => {
    active.current = false;
    sr.current?.stop();
    sr.current = null;
    setInterim('');
  }, []);

  useEffect(
    () => () => {
      active.current = false;
      sr.current?.stop();
    },
    [],
  );

  return { text, interim, error, start, stop, setText };
}
