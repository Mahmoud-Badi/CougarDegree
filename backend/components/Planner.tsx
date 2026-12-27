'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { AnimatePresence, motion } from 'motion/react';
import { buildDegreeMap, openRows, toggle } from '@/lib/degreeMap';
import type { GradesByCourse } from '@/lib/grades';
import { findCourses, type CourseName } from '@/lib/majors';
import { lowerFirst, plural, rowLabel, termName } from '@/lib/names';
import { codesIn, matchCourses } from '@/lib/passed';
import { CREDIT_LIMITS, emptyState, fromQuery, startTerms, toQuery, type PlanState } from '@/lib/planState';
import { applyMoves, cannotWait, loadIn, moveTargets, planRest, spreadOut, troubles, weightOf, type PlannedTerm, type Trouble, type When } from '@/lib/schedule';
import type { Courses, Degree } from '@/lib/types';
import { Combobox } from './Combobox';
import { CourseBoard, type Column, type RowState } from './CourseBoard';
import { DetailsDialog } from './DetailsDialog';
import { Meter } from './Meter';
import { Start } from './Start';
import { SwitchMajor } from './SwitchMajor';
import { loadJson, useJson } from './useJson';

type Props = {
  degree: Degree;
  /** Only the courses on this map */
  courses: Courses;
  /** Approved courses for each core area on this map */
  core: Record<string, CourseName[]>;
  /** Past grades of the courses above */
  grades: GradesByCourse;
};

const list = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export function Planner({ degree, courses, core, grades }: Props) {
  const [state, setState] = useState<PlanState>(() => emptyState(buildDegreeMap(degree, courses), new Date(2026, 11, 1)));
  const [today, setToday] = useState<Date | null>(null);
  const [view, setView] = useState<'map' | 'plan'>('map');
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const [names, loadNames] = useJson<CourseName[]>('/data/search.json');
  const top = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);
  const storageKey = `plan:${degree.id}`;

  const map = buildDegreeMap(degree, courses, state.choices, grades, state.used);
  const done = new Set(state.done);
  const open = openRows(map, done);
  const states: Record<string, RowState> = Object.fromEntries(map.nodes.map(({ id }) =>
    [id, done.has(id) ? 'passed' : open.has(id) ? 'open' : 'locked']));
  const passedCredits = map.nodes.reduce((sum, node) => sum + (done.has(node.id) ? node.credits : 0), 0);
  const total = map.nodes.reduce((sum, node) => sum + node.credits, 0);
  const update = (change: Partial<PlanState>) => setState(old => ({ ...old, ...change }));

  // A shared link wins over what this browser remembers. "?passed=" comes from the page of another major.
  useEffect(() => {
    if (loaded.current) return; // the link is gone from the address after the first run
    loaded.current = true;
    const now = new Date();
    const query = new URLSearchParams(location.search);
    const passed = query.get('passed');
    let start: PlanState | null = fromQuery(map, query, now);
    let known = Boolean(start || passed);
    if (!start) {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
        known ||= saved?.done?.length > 0 || saved?.extra?.length > 0;
        start = { ...emptyState(map, now), ...saved };
      } catch { start = emptyState(map, now); }
    }
    const rows = new Set(map.nodes.map(node => node.id));
    start = { ...start!, done: start!.done.filter(id => rows.has(id)) };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(now);
    setState(start);
    setGuide(!known);
    if (query.get('view') === 'plan') setView('plan');
    if (location.search) history.replaceState(null, '', location.pathname);
    if (passed) void addCourses(passed.split('_').map(code => code.replace(/(\d{4})$/, ' $1')), start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!today) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      if (state.done.length > 0) localStorage.setItem('last-plan', degree.id);
    } catch { /* private window: nothing is remembered */ }
  }, [state, today, storageKey, degree.id]);

  async function addCourses(codes: string[], from: PlanState = state) {
    const all = await loadJson<Courses>('/data/courses.json').catch(() => courses);
    const match = matchCourses(map, all, codes.filter(code => code in all && !Object.values(from.used).includes(code)), new Set(from.done));
    const rows = Object.entries(match.rows);
    const already = (code: string) => from.done.some(id => map.byId.get(id)!.codes.includes(code));
    const extra = match.extra.filter(code => !already(code));
    setState({
      ...from,
      done: [...from.done, ...rows.map(([id]) => id)],
      choices: { ...from.choices, ...match.choices },
      used: { ...from.used, ...Object.fromEntries(rows.filter(([id]) => !map.byId.get(id)!.item.options).map(([id, c]) => [id, c[0]])) },
      extra: [...new Set([...from.extra, ...extra])]
    });
    const slots = rows.filter(([id]) => !map.byId.get(id)!.item.options).map(([id, c]) => `${c[0]} as ${map.byId.get(id)!.title}`);
    setMessage([
      rows.length > 0 ? `Marked ${plural(rows.length, 'row')} as passed${slots.length > 0 && slots.length < 4 ? `, with ${list(slots)}` : ''}.` : 'Nothing new to mark.',
      ...match.half.filter(h => !already(h.code)).map(h => `${h.code} counts together with ${list(h.missing)}, so add that too.`),
      extra.length > 0 ? `This map has no room for ${list(extra)}. Ask your advisor how ${extra.length > 1 ? 'they count' : 'it counts'}.` : ''
    ].filter(Boolean).join(' '));
  }

  /** Marks courses from a pasted text. False when there are not enough to call it a transcript. */
  function addText(text: string, atLeast = 2): boolean {
    const found = codesIn(text, names ? new Set(names.map(([code]) => code)) : { has: () => true });
    if (found.length < atLeast) return false;
    void addCourses(found);
    return true;
  }

  /** Marks these rows and what they need as passed, or clears them when they all are */
  function toggleAll(ids: string[]) {
    const clear = ids.every(id => done.has(id));
    const next = ids.reduce((set, id) => set.has(id) === clear ? toggle(map, set, id) : set, done as Set<string>);
    update({ done: [...next], used: Object.fromEntries(Object.entries(state.used).filter(([row]) => next.has(row) || !done.has(row))) });
    setMessage('');
  }

  function togglePassed(id: string) {
    const next = toggle(map, done, id);
    const others = Math.abs(next.size - done.size) - 1;
    const name = rowLabel(map.byId.get(id)!, state.choices[id]) || map.byId.get(id)!.title;
    update({ done: [...next], used: Object.fromEntries(Object.entries(state.used).filter(([row]) => next.has(row) || !done.has(row))) });
    setMessage(others < 1 ? '' : next.has(id)
      ? `Also marked ${plural(others, 'course')} you need before ${name}.`
      : `Also cleared ${plural(others, 'course')} that needed ${name}.`);
  }

  function show(next: 'map' | 'plan') {
    setView(next);
    setGuide(false);
    setMessage('');
    if (next === 'plan') track('plan', { degree: degree.id });
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function share() {
    const url = `${location.origin}${location.pathname}?${toQuery(map, state)}${view === 'plan' ? '&view=plan' : ''}`;
    track('share', { degree: degree.id });
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: `${degree.major} plan`, url }).catch(() => {});
      return;
    }
    try { await navigator.clipboard.writeText(url); setMessage('Link copied. It opens this exact plan.'); } catch { prompt('Copy this link', url); }
  }

  function move(id: string, to: string | null) {
    const { [id]: _, ...rest } = state.moves;
    update({ moves: to ? { ...rest, [id]: to } : rest });
    setMessage('');
  }

  const auto = view === 'plan' ? planRest(map, done, state) : [];
  const spread = view === 'plan' ? spreadOut(map, done, auto, state.limit) : [];
  const heavyIn = (terms: PlannedTerm[]) => terms.filter(term => weightOf(map, term) === 'heavy');
  const peak = (terms: PlannedTerm[]) => Math.max(0, ...terms.map(term => loadIn(map, term)));
  const canSpread = heavyIn(auto).length > 0 && (heavyIn(spread).length < heavyIn(auto).length || peak(spread) < peak(auto) - 1);
  const base = state.spread ? spread : auto;
  const plan = applyMoves(map, base, state.moves, state.start);
  const moved = plan.some((term, t) => term.ids.join() !== base[t]?.ids.join());
  const wrong = troubles(map, done, plan);
  const heavyTerms = heavyIn(plan);
  const urgent = view === 'plan' ? cannotWait(map, plan) : undefined;
  const last = plan.at(-1);
  const over = plan.find(term => term.credits > state.limit && term.season !== 'Summer');
  const passedRows = map.nodes.filter(node => done.has(node.id)).map(node => node.id);
  const label = (id: string) => rowLabel(map.byId.get(id)!, state.choices[id]) || map.byId.get(id)!.title;
  /** The courses that make a semester heavy, hardest first */
  const hardest = (term: PlannedTerm) => term.ids.map(id => map.byId.get(id)!).filter(node => (node.rate ?? 0) >= .1)
    .sort((a, b) => b.rate! - a.rate!).slice(0, 3).map(node => state.used[node.id] ?? node.codes[0] ?? node.title);
  /** What is wrong with a row's place: its own trouble, or courses that need it earlier */
  const problemAt = (found: Trouble[], id: string) => {
    const own = found.find(row => row.id === id)?.why;
    const waiting = found.filter(row => map.opens.get(id)!.includes(row.id)).map(row => label(row.id));
    return own ?? (waiting.length > 0 ? `Too late for ${list(waiting.length > 2 ? [waiting[0], `${waiting.length - 1} others`] : waiting)}` : undefined);
  };
  const columns: Column[] = view === 'map'
    ? degree.terms.map((term, t) => {
      const nodes = map.nodes.filter(node => node.term === t);
      return { key: `map-${t}`, title: `Year ${term.year} ${term.season}`, note: plural(nodes.reduce((sum, n) => sum + n.credits, 0), 'credit'), ids: nodes.map(n => n.id) };
    })
    : [
      ...(passedRows.length > 0 ? [{ key: 'passed', title: 'Passed', note: plural(passedCredits, 'credit'), ids: passedRows }] : []),
      ...plan.map(term => ({ key: `plan-${termName(term)}`, title: termName(term), note: plural(term.credits, 'credit'), weight: weightOf(map, term), ids: term.ids }))
    ];

  const openCourses = map.nodes.filter(node => node.item.options && open.has(node.id));
  const codes = passedRows.flatMap(id => state.used[id] ? [state.used[id]] : map.byId.get(id)!.codes);
  const cores = passedRows.filter(id => !state.used[id]).flatMap(id => map.byId.get(id)!.item.core ?? []);

  return (
    <>
      <div className="planner" ref={top}>
        <div className="planner-bar">
          <div className="tabs" role="tablist" aria-label="View">
            {(['map', 'plan'] as const).map(name => (
              <button key={name} type="button" role="tab" aria-selected={view === name} onClick={() => show(name)}>
                {view === name && <motion.span layoutId="tab" className="tab-mark" transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
                <span>{name === 'map' ? 'My courses' : 'My plan'}</span>
              </button>
            ))}
          </div>
          <Combobox<CourseName> className="add-course" label="Add courses you passed" hideLabel
            placeholder="Add a course, or paste your transcript"
            find={text => findCourses(names ?? [], text)} keyOf={([code]) => code} onFocus={loadNames}
            empty={names ? 'No UH course matches that.' : 'Loading courses'}
            onPick={([code]) => addCourses([code])}
            onText={text => addText(text)}>
            {([code, title]) => <><b>{code}</b> {title}</>}
          </Combobox>
          <div className="planner-actions">
            <button type="button" className="button-quiet" onClick={share}>Share</button>
            <button type="button" className="button-quiet" onClick={() => print()}>Print</button>
            {(done.size > 0 || state.extra.length > 0) && (
              <button type="button" className="button-quiet" onClick={() => {
                update({ done: [], used: {}, choices: {}, extra: [], moves: {}, spread: false });
                setMessage('');
                setGuide(view === 'map');
              }}>Clear</button>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {view === 'plan' ? (
            <motion.div key="plan" className="plan-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
              <h2>{last ? <>Done in <motion.span key={termName(last)} initial={{ opacity: 0, y: '.35em' }} animate={{ opacity: 1, y: 0 }}>{termName(last)}</motion.span></> : 'You have passed everything on this map'}</h2>
              <div className="settings">
                <label>Start in <Select value={termName(state.start)} options={startTerms(today ?? new Date(2026, 11, 1)).map(termName)}
                  extra={termName(state.start)} onChange={value => { const [season, year] = value.split(' '); update({ start: { season, year: Number(year) } as When }); }} /></label>
                <label>Take up to <Select value={String(state.limit)} options={CREDIT_LIMITS.map(String)} onChange={value => update({ limit: Number(value) })} /> credits a semester</label>
                <label>Summer classes <Select value={state.summers ? 'yes' : 'no'} options={['no', 'yes']} onChange={value => update({ summers: value === 'yes' })} /></label>
              </div>
              {over && moved ? <p>{termName(over)} is over your {state.limit} credit limit.</p> : over && <p>One course is bigger than your limit, so its semester goes over.</p>}
            </motion.div>
          ) : guide ? (
            <Start key="start" terms={degree.terms.map(term => `Year ${term.year} ${term.season}`)} onNew={() => show('plan')} onClose={() => setGuide(false)}
              onTranscript={text => { const read = addText(text, 1); if (read) setGuide(false); return read; }}
              onThrough={term => { toggleAll(map.nodes.filter(node => node.term <= term).map(node => node.id)); setGuide(false); }} />
          ) : (
            <motion.p key="map" className="planner-tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
              Tap every course you&apos;ve passed. White courses are open to you next, and the arrows show what each one leads to.
              {' '}<span className="legend"><Meter level="high" /> More bars mean more past students struggled.</span>
            </motion.p>
          )}
        </AnimatePresence>

        {view === 'plan' && plan.length > 0 && (
          <div className="plan-notes">
            {wrong.length > 0 && (
              <p role="status" className="plan-note" data-wrong>
                <b>{plural(wrong.length, 'course')} {wrong.length === 1 ? 'does' : 'do'}n&apos;t fit there.</b> {wrong.slice(0, 3).map(({ id, why }) => `${label(id)}: ${lowerFirst(why)}.`).join(' ')}
              </p>
            )}
            {heavyTerms.length > 0 ? (
              <p className="plan-note">
                <b>{heavyTerms.length === 1 ? `${termName(heavyTerms[0])} is a heavy semester.` : `${heavyTerms.length} heavy semesters: ${list(heavyTerms.map(termName))}.`}</b>{' '}
                {hardest(heavyTerms[0]).length > 1 ? `${heavyTerms.length > 1 ? termName(heavyTerms[0]) : 'It'} puts ${list(hardest(heavyTerms[0]))} together.` : 'It has a lot of credits.'}
              </p>
            ) : <p className="plan-note"><b>No heavy semesters.</b> {state.spread ? 'The hard courses are spread out.' : 'Going by how past students did.'}</p>}
            <div className="plan-fixes">
              {(canSpread || state.spread) && (
                <button type="button" className="button-light" onClick={() => { track('spread', { degree: degree.id }); update({ spread: !state.spread, moves: {} }); }}>
                  {state.spread ? "Back to UH's order" : 'Spread out the hard courses'}
                </button>
              )}
              {moved && <button type="button" className="button-quiet" onClick={() => update({ moves: {} })}>Undo my moves</button>}
            </div>
            <p className="plan-note">Tap a course to see grades and professors, or to move it<span className="for-mouse">. You can drag it too</span>.</p>
          </div>
        )}

        <CourseBoard map={map} columns={columns} states={states} used={state.used} choices={state.choices} urgent={urgent}
          trouble={new Map(wrong.map(({ id, why }) => [id, why]))} label={view === 'map' ? `${degree.major} degree map` : 'My semester plan'}
          onCard={view === 'map' ? togglePassed : setDetails} onDetails={setDetails}
          onColumn={view === 'map' ? toggleAll : undefined} onMove={view === 'plan' ? move : undefined} />

        {view === 'plan' && urgent!.size > 0 && (
          <p className="planner-tip">Courses marked &ldquo;Can&apos;t wait&rdquo; start the longest chain. Put one off and you finish later.</p>
        )}
        {state.extra.length > 0 && (
          <p className="planner-tip">Passed, but no room on this map: {list(state.extra)}.{' '}
            <button type="button" className="link" onClick={() => update({ extra: [] })}>Remove</button></p>
        )}
      </div>

      <div className="dock">
        <div className="dock-bar" role="progressbar" aria-label="Credits passed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={passedCredits}>
          <motion.span animate={{ scaleX: passedCredits / total }} initial={false} transition={{ type: 'spring', stiffness: 160, damping: 26 }} />
        </div>
        <p aria-live="polite">
          <b>{passedCredits} of {total} credits.</b>{' '}
          <span>{message || (passedCredits === 0 ? view === 'map' ? 'Tap a course you have passed.' : 'This is the whole degree.'
            : view === 'plan' ? `${total - passedCredits} left.`
            : openCourses.length > 0 ? `Open next: ${openCourses.slice(0, 4).map(node => rowLabel(node, state.choices[node.id])).join(', ')}${openCourses.length > 4 ? ` and ${openCourses.length - 4} more` : ''}.` : '')}</span>
        </p>
        <div className="dock-actions">
          {view === 'map'
            ? <button type="button" className="button-light" onClick={() => show('plan')}>{done.size > 0 ? 'Plan the rest' : 'Plan it'}</button>
            : <button type="button" className="button-light" onClick={() => show('map')}>Edit courses</button>}
        </div>
      </div>

      <DetailsDialog id={details} credits={passedCredits} map={map} courses={courses} core={core} grades={grades}
        why={details ? problemAt(wrong, details) : undefined}
        term={plan.filter(term => details && term.ids.includes(details)).map(termName)[0]}
        targets={view === 'plan' && details && !done.has(details) ? moveTargets(base, state.start).map(term => {
          const name = termName(term);
          const after = applyMoves(map, base, { ...state.moves, [details]: name }, state.start);
          return { name, why: problemAt(troubles(map, done, after), details) };
        }) : undefined}
        onMove={to => move(details!, to)}
        state={details ? states[details] : undefined}
        choice={details ? state.choices[details] : undefined} used={details ? state.used[details] : undefined}
        onChoice={(id, choice) => update({ choices: { ...state.choices, [id]: choice } })}
        onUse={(id, code) => {
          const { [id]: _, ...rest } = state.used;
          update({ used: code ? { ...rest, [id]: code } : rest });
        }}
        onToggle={togglePassed} onClose={() => setDetails(null)} />

      <SwitchMajor current={degree} codes={[...codes, ...state.extra]} cores={cores} />
    </>
  );
}

function Select({ value, options, extra, onChange }: { value: string; options: string[]; extra?: string; onChange: (value: string) => void }) {
  const all = extra && !options.includes(extra) ? [extra, ...options] : options;
  return (
    <select value={value} onChange={event => onChange(event.target.value)}>
      {all.map(option => <option key={option}>{option}</option>)}
    </select>
  );
}
