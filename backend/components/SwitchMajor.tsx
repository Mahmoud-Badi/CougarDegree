'use client';
import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { compareDegrees } from '@/lib/compare';
import { findMajors } from '@/lib/majors';
import { fullName } from '@/lib/names';
import type { Courses, Degree } from '@/lib/types';
import { loadJson } from './useJson';

const SHOWN = 8;

/** Compares the passed courses with every other degree */
export function SwitchMajor({ current, codes, cores }: { current: Degree; codes: string[]; cores: string[] }) {
  const [data, setData] = useState<{ degrees: Degree[]; courses: Courses } | null>(null);
  const [status, setStatus] = useState<'closed' | 'loading' | 'open' | 'failed'>('closed');
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const passed = useDeferredValue(codes.join('_'));

  const start = async () => {
    setStatus('loading');
    try {
      const [degrees, courses] = await Promise.all([loadJson<Degree[]>('/data/degrees.json'), loadJson<Courses>('/data/courses.json')]);
      setData({ degrees, courses });
      setStatus('open');
    } catch { setStatus('failed'); }
  };

  const ranked = data ? compareDegrees(data.degrees, data.courses, passed ? passed.split('_') : [], cores) : [];
  const own = ranked.find(row => row.degree.id === current.id);
  const wanted = new Set(findMajors(ranked.map(row => row.degree), text).map(d => d.id));
  const others = ranked.filter(row => row.degree.id !== current.id && wanted.has(row.degree.id));
  const rows = own ? [own, ...(all ? others : others.slice(0, SHOWN))] : [];
  const longest = Math.max(...rows.map(row => row.degree.credits), 1);

  return (
    <section className="switch" aria-labelledby="switch-title">
      <h2 id="switch-title">What if I switched?</h2>
      {codes.length + cores.length === 0 ? (
        <p className="lead">Tap the courses you&apos;ve passed first. Then this compares them with every other degree at UH.</p>
      ) : status !== 'open' ? (
        <>
          <p className="lead">See how many of your credits would still count in each of the other degrees.</p>
          <button type="button" className="button button-big" onClick={start} disabled={status === 'loading'}>Compare all degrees</button>
          {status === 'failed' && <p role="alert">The degree list could not load. Please try again.</p>}
        </>
      ) : (
        <>
          <div className="switch-head">
            <p className="lead">Red is what already counts. The number is what you would have left to take.</p>
            <label className="field">Find a major <input type="search" value={text} onChange={event => setText(event.target.value)} placeholder="Biology" /></label>
          </div>
          <ol className="switch-list">
            {rows.map(({ degree, counted, left }) => (
              <motion.li key={degree.id} layout transition={{ type: 'spring', stiffness: 300, damping: 34 }}>
                <Link href={degree.id === current.id ? '#' : `/major/${degree.id}?passed=${passed.replaceAll(' ', '')}`} prefetch={false}
                  aria-label={`${fullName(degree)}: ${counted} credits count, ${left} left`}>
                  <span className="switch-name">{fullName(degree)}{degree.id === current.id && <small> your major now</small>}</span>
                  <span className="switch-bar" style={{ width: `${degree.credits / longest * 100}%` }}>
                    <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: counted / degree.credits }} transition={{ type: 'spring', stiffness: 120, damping: 24 }} />
                  </span>
                  <span className="switch-left"><b>{left}</b> left</span>
                </Link>
              </motion.li>
            ))}
          </ol>
          {others.length === 0 && <p>No degree matches that.</p>}
          {!all && others.length > SHOWN && <button type="button" className="button-quiet" onClick={() => setAll(true)}>Show all {others.length}</button>}
          <p className="fine">A rough count: it matches your courses to each map, and does not check grades, residency or admission rules.</p>
        </>
      )}
    </section>
  );
}
