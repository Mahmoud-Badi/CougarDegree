'use client';
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  buildWeeks, clashes, clock, datesText, hasTime, howText, kindText, NO_WISHES, pastOf, pickedIn, seatsUrl, timeText,
  type Bundle, type ClassInfo, type Weeks, type Wishes
} from '@/lib/classes';
import type { GradesByCourse } from '@/lib/grades';
import { plural } from '@/lib/names';
import type { Courses } from '@/lib/types';
import { Icon } from './Icon';
import { Sections } from './Sections';
import { useSubjects } from './useSubjects';

export type WeekRow = {
  id: string;
  title: string;
  /** The courses in this row. None when the student still has to choose one. */
  codes: string[];
  /** Other courses could take this place */
  others: boolean;
};
type Props = {
  term: string;
  /** Every semester of the plan that UH has a class list for */
  terms: string[];
  onTerm: (term: string) => void;
  rows: WeekRow[];
  courses: Courses;
  grades: GradesByCourse;
  profs: Record<string, string>;
  saved: Record<string, string[]>;
  onSave: (saved: Record<string, string[]>) => void;
  onDetails: (id: string) => void;
  /** Picks a course for every open row. Missing while the courses load. */
  onFill?: (ids: string[]) => void;
  /** The semester the student graduates after */
  finish?: string;
};

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WHY = {
  none: 'has no lecture and lab that go together',
  full: 'has no seats left',
  wishes: "doesn't fit what you asked for",
  overlap: 'is always at the same time as another course'
};
const reviews = (name: string) => `https://www.ratemyprofessors.com/search/professors/1109?q=${encodeURIComponent(name)}`;
const SYLLABI = 'https://uh.simplesyllabus.com/en-US/syllabus-library';

/** One semester as a real week: the classes UH lists, who teaches them, and a schedule without overlaps */
export function MyWeek({ term, terms, onTerm, rows, courses, grades, profs, saved, onSave, onDetails, onFill, finish }: Props) {
  const codes = rows.flatMap(row => row.codes);
  const { listed, failed } = useSubjects(codes, term);
  const [wishes, setWishes] = useState<Wishes>(NO_WISHES);
  const [found, setFound] = useState<{ result: Weeks; i: number; before: Record<string, string[]> } | null>(null);
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const calendar = useRef<HTMLDivElement>(null);

  const classes = listed?.classes ?? {};
  const picks = pickedIn(saved, term, codes, classes);
  const all = Object.values(picks).flat();
  const conflicts = clashes(picks);
  const missing = listed ? codes.filter(code => !classes[code]) : [];
  const credits = Object.keys(picks).reduce((sum, code) => sum + (courses[code]?.credits ?? 0), 0);
  const known = Object.entries(picks).flatMap(([code, bundle]) => {
    const past = pastOf(listed?.professors[code], bundle[0].who);
    return past ? [{ ...past, credits: courses[code]?.credits ?? 0 }] : [];
  });
  const knownCredits = known.reduce((sum, one) => sum + one.credits, 0);

  const withPicks = (next: Record<string, Bundle>, base = saved) => ({
    ...Object.fromEntries(Object.entries(base).filter(([code]) => !codes.includes(code))),
    ...Object.fromEntries(Object.entries(next).map(([code, bundle]) => [code, [term, ...bundle.map(one => one.n)]]))
  });

  function build() {
    if (!listed) return;
    const wanted = codes.filter(code => classes[code]).map(code => ({
      code, credits: courses[code]?.credits ?? 3, classes: classes[code], professors: listed.professors[code], course: grades[code], professor: profs[code],
      keep: kept.has(code) ? picks[code]?.map(one => one.n) : undefined
    }));
    const result = buildWeeks(wanted, wishes);
    setFound({ result, i: 0, before: saved });
    setOpen(null);
    if (result.weeks.length > 0) onSave(withPicks(result.weeks[0].picks));
    // the calendar is below the button on a phone
    if (matchMedia('(max-width: 60rem)').matches) calendar.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function step(by: number) {
    if (!found) return;
    const count = found.result.weeks.length;
    const i = (found.i + by + count) % count;
    setFound({ ...found, i });
    onSave(withPicks(found.result.weeks[i].picks));
  }
  function pick(code: string, bundle: Bundle | null) {
    const { [code]: _, ...rest } = saved;
    onSave(bundle ? { ...rest, [code]: [term, ...bundle.map(one => one.n)] } : rest);
    setKept(old => bundle ? new Set([...old, code]) : new Set([...old].filter(one => one !== code)));
    setFound(null);
  }
  function keep(code: string) {
    setKept(old => old.has(code) ? new Set([...old].filter(one => one !== code)) : new Set([...old, code]));
  }
  const wish = (change: Partial<Wishes>) => { setWishes(old => ({ ...old, ...change })); setFound(null); };
  function show(code: string) {
    setOpen(code);
    requestAnimationFrame(() => document.getElementById(`week-${code.replace(' ', '-')}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }
  async function copy() {
    await navigator.clipboard.writeText(Object.entries(picks).map(([code, bundle]) => `${code}: ${bundle.map(one => one.n).join(' and ')}`).join('\n')).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const openRows = rows.filter(row => row.codes.length === 0).map(row => row.id);
  const picked = Object.keys(picks).length;
  const total = found?.result.weeks.length ?? 0;
  return (
    <section className="week">
      <div className="week-side">
        <form className="week-wishes" onSubmit={event => { event.preventDefault(); build(); }}>
          <h3>What should your week look like?</h3>
          <div>
            <label>Start
              <select value={wishes.from} onChange={event => wish({ from: Number(event.target.value) })}>
                <option value={0}>any time</option>
                {[540, 600, 660, 720].map(time => <option key={time} value={time}>{time === 720 ? 'noon' : clock(time)} or later</option>)}
              </select>
            </label>
            <label>End
              <select value={wishes.to} onChange={event => wish({ to: Number(event.target.value) })}>
                <option value={1440}>any time</option>
                {[840, 960, 1050, 1140].map(time => <option key={time} value={time}>by {clock(time)}</option>)}
              </select>
            </label>
            <label>Online
              <select value={wishes.online} onChange={event => wish({ online: event.target.value as Wishes['online'] })}>
                <option value="any">is fine</option>
                <option value="no">no</option>
                <option value="only">only</option>
              </select>
            </label>
          </div>
          <fieldset>
            <legend>Days off</legend>
            {DAY_NAMES.slice(0, 5).map((name, day) => (
              <label key={name}><input type="checkbox" checked={wishes.free.includes(String(day))}
                onChange={event => wish({ free: event.target.checked ? wishes.free + day : wishes.free.replace(String(day), '') })} /><span>{name}</span></label>
            ))}
          </fieldset>
          <label className="week-full"><input type="checkbox" checked={wishes.full} onChange={event => wish({ full: event.target.checked })} /> Use full classes too</label>
          <button type="submit" className="button" disabled={!listed || codes.length === 0}>{picked > 0 ? 'Build it again' : 'Build my week'}</button>
          <p className="fine">It picks classes that don&apos;t overlap, with the professors whose past students got the best grades.{kept.size > 0 ? ' The ones you picked yourself stay.' : ''}</p>
        </form>

        {openRows.length > 0 && (
          <div className="week-fill">
            <p><b>{plural(openRows.length, 'open spot')}.</b> I can fill {openRows.length === 1 ? 'it' : 'them'} with classes you&apos;re ready for, have seats, and had the fewest past students struggle.</p>
            <button type="button" className="button" disabled={!onFill} onClick={() => { onFill?.(openRows); setFound(null); }}>Fill {openRows.length === 1 ? 'it' : 'them'} for me</button>
          </div>
        )}

        <ul className="week-courses">
          {rows.map(row => row.codes.length === 0 ? (
            <li key={row.id} className="week-course">
              <div className="week-course-head"><p><b>{row.title}</b><small>You still have to choose this class</small></p>
                <button type="button" className="button-quiet" onClick={() => onDetails(row.id)}>Choose</button></div>
            </li>
          ) : row.codes.map(code => {
            const bundle = picks[code];
            const list = classes[code];
            const isOpen = open === code;
            return (
              <li key={code} id={`week-${code.replace(' ', '-')}`} className="week-course" data-open={isOpen || undefined}>
                <div className="week-course-head">
                  <p><b>{code}</b> {courses[code]?.title}
                    {!listed ? <small>{failed ? 'The class list could not load. Reload the page to try again.' : 'Loading classes'}</small>
                      : !list ? <small className="picker-needs">Not on UH&apos;s list for {term}</small>
                      : !bundle && <small>{plural(list.length, 'class')}, {list.filter(one => one.open > 0).length} with open seats</small>}
                  </p>
                  {listed && (list ? <button type="button" className="button-quiet" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : code)}>{isOpen ? 'Done' : bundle ? 'Change' : 'Pick'}</button>
                    : <button type="button" className="button-quiet" onClick={() => onDetails(row.id)}>{row.others ? 'Swap or move' : 'Move it'}</button>)}
                </div>
                {bundle && !isOpen && bundle.map(info => <Picked key={info.n} info={info} code={code} term={term} parts={bundle.length} past={pastOf(listed?.professors[code], info.who)} />)}
                {bundle && !isOpen && (
                  <p className="week-links">
                    <button type="button" className="link" aria-pressed={kept.has(code)} onClick={() => keep(code)}>{kept.has(code) ? 'Kept when you build again' : 'Keep this one'}</button>
                    <a href={seatsUrl(code, term, bundle[0].session)} target="_blank" rel="noreferrer">Seats right now</a>
                    {row.others && <button type="button" className="link" onClick={() => onDetails(row.id)}>Swap the course</button>}
                    {bundle[0].who && <a href={reviews(bundle[0].who)} target="_blank" rel="noreferrer">Read reviews</a>}
                  </p>
                )}
                {isOpen && list && <Sections code={code} classes={list} professors={listed?.professors[code]} picked={bundle?.map(one => one.n)} others={picks} onPick={next => pick(code, next)} />}
              </li>
            );
          }))}
        </ul>
      </div>

      <div className="week-main" ref={calendar}>
        <div className="week-head">
          <h2>My week</h2>
          <label>in <select value={term} onChange={event => { onTerm(event.target.value); setFound(null); setOpen(null); }}>{terms.map(name => <option key={name}>{name}</option>)}</select></label>
          {found && total > 1 && (
            <div className="week-steps">
              <button type="button" className="button-quiet" aria-label="Week before" onClick={() => step(-1)}><Icon name="arrow" /></button>
              <span aria-live="polite">Option {found.i + 1} of {total}</span>
              <button type="button" className="button-quiet" aria-label="Next week" onClick={() => step(1)}><Icon name="arrow" /></button>
            </div>
          )}
        </div>
        {found && found.result.stuck.length > 0 && (
          <p role="status" className="plan-note" data-wrong><b>Left out:</b> {found.result.stuck.map(one => `${one.code} ${WHY[one.why]}`).join(', ')}. {found.result.stuck.some(one => one.why === 'full') ? 'For a full class, swap the course, or tick “Use full classes too” and watch for a seat.' : 'Change what you asked for, or pick a class yourself.'}</p>
        )}
        {conflicts.length > 0 && <p role="status" className="plan-note" data-wrong><b>Two classes at once:</b> {conflicts.map(pair => pair.join(' and ')).join(', ')}.</p>}

        <Calendar picks={picks} onPick={show} empty={listed && codes.length > missing.length ? (
          <div className="week-empty"><p><b>Your week is empty.</b> Build it in one tap, or pick each class yourself.</p><button type="button" className="button" onClick={build}>Build my week</button></div>
        ) : null} />

        {picked > 0 && (
          <div className="week-sum">
            <dl>
              <div><dt>{picked === codes.length && openRows.length === 0 ? 'Credits' : 'Credits picked so far'}</dt><dd>{credits}</dd></div>
              {knownCredits > 0 && <div><dt>Average grade these professors gave{known.length < picked ? `, for ${known.length} of ${picked} courses` : ''}</dt><dd>{(known.reduce((sum, one) => sum + one.gpa * one.credits, 0) / knownCredits).toFixed(2)}</dd></div>}
              {finish && <div><dt>You graduate after</dt><dd>{finish}</dd></div>}
            </dl>
            <div className="week-enroll">
              <h3>Sign up in myUH with these numbers</h3>
              <ul>{Object.entries(picks).map(([code, bundle]) => <li key={code}><span>{code}</span> <b>{bundle.map(one => one.n).join(', ')}</b>{all.length > picked && bundle.length > 1 ? ` ${bundle.map(one => kindText(one.kind).toLowerCase()).join(' and ')}` : ''}</li>)}</ul>
              <p>
                <button type="button" className="button" onClick={copy}>{copied ? 'Copied' : 'Copy class numbers'}</button>
                {found && <button type="button" className="button-quiet" onClick={() => { onSave(found.before); setFound(null); }}>Undo</button>}
              </p>
            </div>
          </div>
        )}
        {listed && (
          <p className="fine">Classes and seats are from <a href="https://classbrowser.uh.edu" target="_blank" rel="noreferrer">UH&apos;s public class list</a> on {new Date(`${listed.checked}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. Seats change every day, so check before you sign up.
            {Object.values(picks).some(bundle => bundle.length > 1) && ' UH’s list doesn’t say which lab belongs to which lecture. myUH tells you when a pair doesn’t work.'}
            {' '}For how a class runs, see a past syllabus in <a href={SYLLABI} target="_blank" rel="noreferrer">UH&apos;s syllabus library</a>.</p>
        )}
      </div>
    </section>
  );
}

function Picked({ info, code, term, parts, past }: { info: ClassInfo; code: string; term: string; parts: number; past: { gpa: number; rate: number } | null }) {
  return (
    <div className="week-picked" aria-label={`${code} in ${term}`}>
      <p><b>{info.who ?? 'Professor not posted'}</b>{parts > 1 && `, ${kindText(info.kind).toLowerCase()}`}</p>
      {info.who && (parts === 1 || info.kind !== 'LAB') && <p>{past ? `${past.gpa.toFixed(2)} average, ${Math.round(past.rate * 100)}% D, F or dropped` : 'No past grades in this course'}</p>}
      {(hasTime(info) || info.where) && <p>{[hasTime(info) && timeText(info), info.where, info.campus && `${info.campus} campus`].filter(Boolean).join(', ')}</p>}
      <p>{howText(info)}{info.dates && `, runs ${datesText(info.dates)}`}, <span data-full={info.open === 0 || undefined}>{info.open === 0 ? 'no seats open' : `${plural(info.open, 'seat')} open`}</span></p>
    </div>
  );
}

/** The week as a grid from the first class to the last, one column for each day */
function Calendar({ picks, onPick, empty }: { picks: Record<string, Bundle>; onPick: (code: string) => void; empty: React.ReactNode }) {
  const all = Object.entries(picks).flatMap(([code, bundle]) => bundle.map(info => ({ code, info })));
  const timed = all.filter(({ info }) => info.when);
  const loose = all.filter(({ info }) => !info.when);
  const days = Math.max(5, ...timed.flatMap(({ info }) => [...info.when![0]].map(day => Number(day) + 1)));
  const from = Math.min(9 * 60, ...timed.map(({ info }) => Math.floor(info.when![1] / 60) * 60));
  const to = Math.max(16 * 60, ...timed.map(({ info }) => Math.ceil(info.when![2] / 60) * 60));
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  const blocks = Array.from({ length: days }, (_, day) => {
    const here = timed.filter(({ info }) => info.when![0].includes(String(day))).sort((a, b) => a.info.when![1] - b.info.when![1]);
    // classes at the same time share the width
    return here.map((one, i) => {
      const beside = here.filter((other, k) => k !== i && other.info.when![1] < one.info.when![2] && one.info.when![1] < other.info.when![2]);
      return { ...one, lanes: Math.min(3, beside.length + 1), lane: Math.min(2, beside.filter(other => here.indexOf(other) < i).length) };
    });
  });
  return (
    <>
      <div className="calendar" style={{ '--days': days, '--hours': hours.length } as React.CSSProperties}>
        <div className="calendar-days" aria-hidden="true">{DAY_NAMES.slice(0, days).map(name => <span key={name}>{name}</span>)}</div>
        <div className="calendar-hours" aria-hidden="true">{hours.map(hour => <span key={hour}>{clock(hour)}</span>)}</div>
        <div className="calendar-grid">
          {blocks.map((list, day) => (
            <div key={day} className="calendar-day">
              <AnimatePresence>
                {list.map(({ code, info, lanes, lane }, i) => (
                  <motion.button key={`${code}-${info.kind}`} type="button" className="calendar-class" data-lab={info.kind === 'LAB' || undefined} data-clash={lanes > 1 || undefined} data-short={info.when![2] - info.when![1] < 75 || undefined} onClick={() => onPick(code)}
                    aria-label={`${code} ${kindText(info.kind)}, ${DAY_NAMES[day]} ${clock(info.when![1])} to ${clock(info.when![2])}${info.who ? `, ${info.who}` : ''}`}
                    style={{ left: `${lane / lanes * 100}%`, width: `${100 / lanes}%` }}
                    initial={{ opacity: 0, scale: .92, top: `${(info.when![1] - from) / (to - from) * 100}%`, height: `${(info.when![2] - info.when![1]) / (to - from) * 100}%` }}
                    animate={{ opacity: 1, scale: 1, top: `${(info.when![1] - from) / (to - from) * 100}%`, height: `${(info.when![2] - info.when![1]) / (to - from) * 100}%` }}
                    exit={{ opacity: 0, scale: .92 }} transition={{ type: 'spring', stiffness: 300, damping: 32, delay: (day + i) * .025 }}>
                    <b>{code}</b><span>{info.kind === 'LAB' ? 'Lab' : info.who?.split(' ').slice(1).join(' ')}</span><small>{clock(info.when![1])} to {clock(info.when![2])}</small>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          ))}
          {all.length === 0 && empty}
        </div>
      </div>
      {loose.length > 0 && (
        <ul className="calendar-loose">
          {loose.map(({ code, info }) => <li key={info.n}><button type="button" onClick={() => onPick(code)}><b>{code}</b> {hasTime(info) ? `${timeText(info)}, ${howText(info).toLowerCase()}` : howText(info)}</button></li>)}
        </ul>
      )}
    </>
  );
}
