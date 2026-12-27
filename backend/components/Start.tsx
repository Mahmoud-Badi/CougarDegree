'use client';
import { useState } from 'react';
import { motion } from 'motion/react';

type Props = {
  /** Semesters of UH's map, in order */
  terms: string[];
  onNew: () => void;
  /** Returns false when the text holds no courses */
  onTranscript: (text: string) => boolean;
  onThrough: (term: number) => void;
  onClose: () => void;
};

/** Asks a first-time visitor one question, so the map is never the first thing to figure out */
export function Start({ terms, onNew, onTranscript, onThrough, onClose }: Props) {
  const [some, setSome] = useState(false);
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <motion.section className="start" aria-labelledby="start-title" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .3 }}>
      <h2 id="start-title">{some ? 'What have you passed?' : 'Where are you now?'}</h2>
      {!some ? (
        <div className="start-choices">
          <button type="button" onClick={onNew}><b>I&apos;m just starting</b> Show me the whole plan</button>
          <button type="button" onClick={() => setSome(true)}><b>I&apos;ve passed some classes</b> Mark them and plan the rest</button>
        </div>
      ) : (
        <div className="start-ways">
          <form onSubmit={event => { event.preventDefault(); setFailed(!onTranscript(text)); }}>
            <label htmlFor="transcript"><b>Paste your transcript</b> Open your unofficial transcript in myUH, copy all of it and paste it here. It is read on your device and not sent anywhere.</label>
            <textarea id="transcript" rows={4} value={text} spellCheck={false} placeholder="COSC 1336, MATH 2413, ENGL 1301" onChange={event => { setText(event.target.value); setFailed(false); }} />
            {failed && <p role="alert">No UH courses found in that text. Courses look like COSC 1336.</p>}
            <button type="submit" className="button-light" disabled={!text.trim()}>Mark these courses</button>
            <p>It marks every course it finds, so clear any you failed or dropped.</p>
          </form>
          <div>
            <label htmlFor="through"><b>Or mark whole semesters</b> I followed UH&apos;s map and finished everything through</label>
            <select id="through" value="" onChange={event => onThrough(Number(event.target.value))}>
              <option value="" disabled>Pick a semester</option>
              {terms.map((term, i) => <option key={term} value={i}>{term}</option>)}
            </select>
            <p><b>Or tap them one by one</b></p>
            <button type="button" className="button-quiet" onClick={onClose}>Go to the map</button>
          </div>
        </div>
      )}
    </motion.section>
  );
}
