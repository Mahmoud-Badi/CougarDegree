'use client';
import { useId, useState } from 'react';

type Props = {
  /** Marks the courses in the text. False when it holds none. */
  onText: (text: string) => Promise<boolean>;
};

/** Reads a transcript from a PDF or from pasted text, on the student's own device */
export function TranscriptInput({ onText }: Props) {
  const id = useId();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'ready' | 'reading' | 'nothing' | 'unreadable'>('ready');

  const read = async (get: () => Promise<string>) => {
    setStatus('reading');
    try { setStatus(await onText(await get()) ? 'ready' : 'nothing'); } catch { setStatus('unreadable'); }
  };

  return (
    <form className="transcript" onSubmit={event => { event.preventDefault(); void read(async () => text); }}>
      <p>Save your unofficial transcript from myUH as a PDF. It is read on your device and not sent anywhere.</p>
      <label className="button-light file" data-busy={status === 'reading' || undefined}>
        {status === 'reading' ? 'Reading it' : 'Choose the PDF'}
        <input type="file" accept="application/pdf,.pdf" disabled={status === 'reading'} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = ''; // so the same file can be picked again
          if (file) void read(async () => (await import('@/lib/readPdf')).readPdf(file));
        }} />
      </label>
      <div role="alert">
        {status === 'nothing' && <p><b>No UH courses found.</b> Courses look like COSC 1336. If the PDF is a scan, type your courses below instead.</p>}
        {status === 'unreadable' && <p><b>That file could not be read.</b> Open it, copy everything and paste it below.</p>}
      </div>
      <label htmlFor={id}>Or paste the text, or type your courses</label>
      <textarea id={id} rows={3} value={text} spellCheck={false} placeholder="COSC 1336, MATH 2413, ENGL 1301" onChange={event => { setText(event.target.value); setStatus('ready'); }} />
      <button type="submit" className="button-quiet" disabled={!text.trim() || status === 'reading'}>Mark these courses</button>
    </form>
  );
}
