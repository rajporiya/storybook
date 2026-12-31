import { useState } from 'react';

export type VoiceNoteLike = {
  id?: string;
  title?: string;
  audio: string;
  transcript?: string;
  durationSec?: number;
  ownerName?: string;
};

/** Audio player with an optional collapsible transcript. */
export function VoicePlayer({
  voice,
  showTranscriptByDefault = false,
  compact = false,
}: {
  voice: VoiceNoteLike;
  showTranscriptByDefault?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(showTranscriptByDefault);
  const transcript = (voice.transcript ?? '').trim();
  if (!voice.audio) return null;

  return (
    <div className={`feat-voice${compact ? ' is-compact' : ''}`}>
      <div className="feat-voice-row">
        <span className="feat-voice-icon" aria-hidden="true">🎙</span>
        <div className="feat-voice-main">
          {voice.title ? <strong className="feat-voice-title">{voice.title}</strong> : null}
          <audio controls preload="metadata" src={voice.audio} className="feat-voice-audio" />
        </div>
        {transcript ? (
          <button type="button" className="feat-btn feat-btn-ghost feat-btn-sm" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
            {open ? 'Hide transcript' : 'Show transcript'}
          </button>
        ) : null}
      </div>
      {open && transcript ? <p className="feat-voice-transcript">{transcript}</p> : null}
    </div>
  );
}
