import { useEffect, useRef, useState } from 'react';

export type RecordedVoice = {
  dataUrl: string;
  mimeType: string;
  durationSec: number;
  blob: Blob;
};

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the recording'));
    reader.readAsDataURL(blob);
  });
}

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Browser voice recorder used by the Voice Studio, guest links and event walls.
 * Produces a base64 data URL plus duration, ready for upload.
 */
export function VoiceRecorder({
  onRecorded,
  onError,
  disabled = false,
  maxSeconds = 300,
  label = 'Record a voice note',
}: {
  onRecorded: (recorded: RecordedVoice) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  maxSeconds?: number;
  label?: string;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [supported, setSupported] = useState(true);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSupported(false);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      recorderRef.current?.state === 'recording' && recorderRef.current.stop();
    };
  }, []);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const start = async () => {
    if (disabled || recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      cancelledRef.current = false;
      startedAtRef.current = Date.now();
      setSeconds(0);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        const elapsedMs = Date.now() - startedAtRef.current;
        const durationSec = Math.max(1, Math.round(elapsedMs / 1000));
        stopTracks();
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        setRecording(false);
        if (cancelledRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'audio/webm' });
        if (!blob.size) {
          onError?.('The recording was empty. Please try again.');
          return;
        }
        try {
          const dataUrl = await blobToDataUrl(blob);
          onRecorded({ dataUrl, mimeType: blob.type || 'audio/webm', durationSec, blob });
        } catch {
          onError?.('That recording could not be read. Please try again.');
        }
      };
      recorder.onerror = () => {
        stopTracks();
        setRecording(false);
        onError?.('The microphone stopped unexpectedly. Please try again.');
      };

      recorder.start(1000);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setSeconds(elapsed);
        if (elapsed >= maxSeconds && recorder.state === 'recording') recorder.stop();
      }, 250);
    } catch (error: any) {
      stopTracks();
      const name = String(error?.name ?? '');
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        onError?.('Microphone access was blocked. Allow microphone access in your browser and try again.');
      } else if (name === 'NotFoundError') {
        onError?.('No microphone was found on this device.');
      } else {
        onError?.('Could not start recording. Check your microphone and try again.');
      }
    }
  };

  const stop = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const cancel = () => {
    cancelledRef.current = true;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  if (!supported) {
    return (
      <div className="feat-recorder is-unsupported">
        <span>Recording isn’t available in this browser. Try Chrome, Edge or Safari on your phone.</span>
      </div>
    );
  }

  return (
    <div className={`feat-recorder${recording ? ' is-recording' : ''}`}>
      {recording ? (
        <>
          <span className="feat-recorder-pulse" aria-hidden="true" />
          <span className="feat-recorder-time">{formatClock(seconds)}</span>
          <span className="feat-recorder-hint">Listening… speak naturally</span>
          <button type="button" className="feat-btn feat-btn-primary" onClick={stop}>
            Stop &amp; keep
          </button>
          <button type="button" className="feat-btn feat-btn-ghost" onClick={cancel}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <button type="button" className="feat-btn feat-btn-record" onClick={() => void start()} disabled={disabled}>
            <span className="feat-rec-dot" aria-hidden="true" />
            {label}
          </button>
          <span className="feat-recorder-hint">Up to {Math.round(maxSeconds / 60)} min · nothing is uploaded until you save</span>
        </>
      )}
    </div>
  );
}
