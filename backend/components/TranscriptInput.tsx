'use client';
import { useId, useState } from 'react';
import { Icon } from './Icon';

type Props = {
  /** Reads the courses in the text. False when it holds none. */
  onText: (text: string) => Promise<boolean>;
};

/** Reads a transcript from a PDF or from pasted text, on the student's own device */
export function TranscriptInput({ onText }: Props) {
  const id = useId();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'ready' | 'reading' | 'nothing' | 'unreadable'>('ready');
  const [over, setOver] = useState(false);
  const busy = status === 'reading';

  const read = async (get: () => Promise<string>) => {
    setStatus('reading');
    try { setStatus(await onText(await get()) ? 'ready' : 'nothing'); } catch { setStatus('unreadable'); }
  };
  const readFile = (file?: File) => {
    if (file && !busy) void read(async () => (await import('@/lib/readPdf')).readPdf(file));
  };

  return (
    <div className="transcript">
      <label className="dropzone" data-over={over || undefined} data-busy={busy || undefined}
        onDragOver={event => { event.preventDefault(); setOver(true); }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Element | null)) setOver(false); }}
        onDrop={event => { event.preventDefault(); setOver(false); readFile(event.dataTransfer.files[0]); }}>
        <span className="dropzone-icon"><Icon name="upload" /></span>
        <b>{busy ? 'Reading your classes' : over ? 'Drop it here' : 'Choose your transcript PDF'}</b>
        <span className="for-mouse">or drop it here</span>
        <small>It is read on your device and never uploaded.</small>
        <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = ''; // so the same file can be picked again
          readFile(file);
        }} />
      </label>
      <div role="alert">
        {status === 'nothing' && <p className="alert"><b>No UH courses found.</b> Courses look like COSC 1336. If the PDF is a scan, type your courses below instead.</p>}
        {status === 'unreadable' && <p className="alert"><b>That file could not be read.</b> Open it, copy everything and paste it below.</p>}
      </div>
      <details className="fold-out" open={status === 'nothing' || status === 'unreadable' || undefined}>
        <summary>Where do I get it?</summary>
        <p>In AccessUH, open myUH Self Service, then Academic Records, then View Unofficial Transcript. Submit it and save the PDF.</p>
      </details>
      <details className="fold-out" open={status === 'nothing' || status === 'unreadable' || undefined}>
        <summary>Paste or type my classes instead</summary>
        <form onSubmit={event => { event.preventDefault(); void read(async () => text); }}>
          <label htmlFor={id} className="sr-only">Transcript text, or a list of courses</label>
          <textarea id={id} rows={4} value={text} spellCheck={false} placeholder="COSC 1336, MATH 2413, ENGL 1301" onChange={event => { setText(event.target.value); setStatus('ready'); }} />
          <button type="submit" className="button" disabled={!text.trim() || busy}>Read these</button>
        </form>
      </details>
    </div>
  );
}
