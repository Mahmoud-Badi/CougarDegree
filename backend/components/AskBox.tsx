'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { track } from '@vercel/analytics';
import { AnimatePresence, motion } from 'motion/react';
import type { Answer } from '@/lib/catalog/answer';
import { courseUrl } from '@/lib/names';

type Reply = Answer | { error: string };

export function AskBox({ examples }: { examples: string[] }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);

  async function ask(question: string) {
    if (busy || !question.trim()) return;
    setText(question);
    setAsked(question);
    setBusy(true);
    setReply(null);
    track('ask');
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
      setReply(await response.json());
    } catch {
      setReply({ error: 'I could not reach the server. Check your connection and try again.' });
    }
    setBusy(false);
  }

  return (
    <div className="ask-main">
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void ask(text); }}>
        <label htmlFor="question">Your question</label>
        <div className="ask-field">
          <input id="question" value={text} onChange={event => setText(event.target.value)} minLength={3} maxLength={300} required autoComplete="off"
            placeholder="What do I need before ACCT 3367?" enterKeyHint="search" />
          <button type="submit" className="button" disabled={busy}>Ask</button>
        </div>
      </form>
      <ul className="examples" aria-label="Example questions">
        {examples.map(example => <li key={example}><button type="button" onClick={() => ask(example)} disabled={busy}>{example}</button></li>)}
      </ul>
      <div className="answer" aria-live="polite">
        <AnimatePresence mode="wait">
          {busy && <motion.p key="busy" className="searching" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Reading the catalog</motion.p>}
          {reply && (
            <motion.div key={asked} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .35, ease: [.2, .8, .2, 1] }}>
              {'error' in reply ? <p className="answer-text">{reply.error}</p> : (
                <>
                  <p className="answer-text">{reply.text}</p>
                  {reply.citations.length > 0 && (
                    <div className="sources">
                      <h3>{reply.citations.length === 1 ? 'Source' : 'Sources'}</h3>
                      <ul>
                        {reply.citations.map(({ code, section, year, url }) => (
                          <li key={url + section}>
                            {code ? <Link href={courseUrl(code)} prefetch={false}>{section}</Link> : <a href={url}>{section}</a>}
                            <span> {year} catalog{code && <>, <a href={url}>UH page</a></>}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
