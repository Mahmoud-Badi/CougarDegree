'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';

export function ReportForm() {
  const [page, setPage] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(new URLSearchParams(location.search).get('page')?.slice(0, 200) ?? '');
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    setError('');
    try {
      const response = await fetch('/api/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ page, message }) });
      const reply = await response.json();
      if (reply.sent) return setState('sent');
      setError(reply.error);
    } catch { setError('I could not reach the server. Check your connection and try again.'); }
    setState('idle');
  }

  if (state === 'sent') {
    return (
      <div className="report-form" role="status">
        <h2>Got it, thank you</h2>
        <p>{page.startsWith('/') ? <Link href={page}>Go back to where you were</Link> : <Link href="/">Go to the home page</Link>}</p>
      </div>
    );
  }
  return (
    <form className="report-form" onSubmit={send}>
      <label>What is wrong?
        <textarea value={message} onChange={event => setMessage(event.target.value)} required minLength={5} maxLength={2000} rows={6}
          placeholder="COSC 3340 says it needs MATH 2305, but the catalog says..." /></label>
      <label>Which page or course?
        <input value={page} onChange={event => setPage(event.target.value)} maxLength={200} placeholder="Optional" /></label>
      <p className="fine">Leave out your name, student ID and grades.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      <button type="submit" className="button" disabled={state === 'busy'}>{state === 'busy' ? 'Sending' : 'Send'}</button>
    </form>
  );
}
