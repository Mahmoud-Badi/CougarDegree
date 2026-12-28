'use client';
import { useEffect, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { buildDegreeMap, creditsNeeded, openRows, toggle, withAdded, type Node } from '@/lib/degreeMap';
import type { Offered } from '@/lib/classes';
import type { GradesByCourse } from '@/lib/grades';
import { findCourses, type CourseName } from '@/lib/majors';
import { coreProgress } from '@/lib/checklist';
import { EXAMPLE, EXAMPLE_PROFESSORS } from '@/lib/example';
import { dropRoute, isCapstone, planRoute, routesFor, routeState, type Route } from '@/lib/capstone';
import { counts, fillRules, forMinor, leftOf, minorNamed, placeCourses, unfinished, withOwn, type Minor, type OwnList } from '@/lib/minors';
import { lowerFirst, plural, rowLabel, termName } from '@/lib/names';
import { codesIn, markPassed, timesAgain } from '@/lib/passed';
import { guessMajor } from '@/lib/report';
import { secondState, waitingIn } from '@/lib/second';
import { addedIn, clearPassed, CREDIT_LIMITS, emptyState, fromQuery, startAfter, startTerms, toQuery, upgrade, type PlanState } from '@/lib/planState';
import { handoff, minorsOf, NO_RECORD, recordOf, withGrade, type StudentRecord } from '@/lib/record';
import { applyMoves, cannotWait, loadIn, moveTargets, planRest, spreadOut, troubles, weightOf, type PlannedTerm, type Trouble, type When } from '@/lib/schedule';
import { readyFor, repeats, slotFor, sortCourses } from '@/lib/slots';
import { readTranscript, settle, type Attempt } from '@/lib/transcript';
import type { Courses, Degree } from '@/lib/types';
import { Checklist } from './Checklist';
import { Combobox } from './Combobox';
import { CourseBoard, type Column, type RowState } from './CourseBoard';
import { DetailsDialog } from './DetailsDialog';
import { Icon } from './Icon';
import { Meter } from './Meter';
import { MyGrades } from './MyGrades';
import { MyWeek } from './MyWeek';
import { Start } from './Start';
import { SwitchMajor } from './SwitchMajor';
import { loadJson, useJson } from './useJson';

type Props = {
  degree: Degree;
  /** Only the courses on this map */
  courses: Courses;
  /** Past grades of the courses above */
  grades: GradesByCourse;
};

type View = 'map' | 'grades' | 'plan' | 'week' | 'check';
/** The first word is left out on a phone */
const TABS: Record<View, [first: string, name: string]> = { map: ['Degree ', 'map'], grades: ['My ', 'grades'], plan: ['My ', 'plan'], week: ['My ', 'week'], check: ['', 'Checklist'] };

const list = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export function Planner({ degree, courses: mapCourses, grades: mapGrades }: Props) {
  const [state, setState] = useState<PlanState>(() => emptyState(buildDegreeMap(degree, mapCourses), new Date(2026, 11, 1)));
  const [record, setRecord] = useState<StudentRecord>(NO_RECORD);
  const [today, setToday] = useState<Date | null>(null);
  const [view, setView] = useState<View>('map');
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  // a made-up student: nothing about them is kept on the device
  const [example, setExample] = useState(false);
  const [names, loadNames] = useJson<CourseName[]>('/data/search.json');
  const [uhMinors, loadMinors] = useJson<Minor[]>('/data/minors.json');
  const [degrees, loadDegrees] = useJson<Degree[]>('/data/degrees.json');
  const [allCourses, loadCourses] = useJson<Courses>('/data/courses.json');
  const [allGrades, loadGrades] = useJson<GradesByCourse>('/data/grades.json');
  const [offered, loadOffered] = useJson<Offered>('/classes/offered.json');
  const [weekTerm, setWeekTerm] = useState<string | null>(null);
  /** The checklist should open at its part about minors */
  const [jump, setJump] = useState<'no' | 'waiting' | 'ready'>('no');
  const top = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);
  const storageKey = `plan:${degree.id}`;

  // the page brings the courses of its own map; the rest load when the student adds others
  const courses = allCourses ?? mapCourses;
  const grades = allGrades ?? mapGrades;
  const mapOf = ({ added, choices, used }: Pick<PlanState, 'added' | 'choices' | 'used'>) =>
    buildDegreeMap(withAdded(degree, added, courses), courses, choices, grades, used);
  const minors = uhMinors && withOwn(uhMinors, state.own);
  const map = mapOf(state);
  const done = new Set(state.done);
  const open = openRows(map, done);
  const states: Record<string, RowState> = Object.fromEntries(map.nodes.map(({ id }) =>
    [id, done.has(id) ? 'passed' : open.has(id) ? 'open' : 'locked']));
  const passedCredits = map.nodes.reduce((sum, node) => sum + (done.has(node.id) ? node.credits : 0), 0);
  const total = creditsNeeded(map, degree);
  const everyCode = [...map.nodes.flatMap(node => codesIn(node, state.used)), ...state.extra];
  const capstoneRoute = map.nodes.some(isCapstone) ? routesFor(degree, courses).find(route => routeState(route, map, state)) : undefined;
  const update = (change: Partial<PlanState>) => setState(old => ({ ...old, ...change }));

  // A shared link wins over what this browser remembers. "?passed=" comes from the page of another major.
  useEffect(() => {
    if (loaded.current) return; // the link is gone from the address after the first run
    loaded.current = true;
    const now = new Date();
    const query = new URLSearchParams(location.search);
    const passed = query.get('passed');
    const linked = mapOf({ added: addedIn(query), choices: {}, used: {} });
    let start: PlanState | null = fromQuery(linked, query, now);
    let known = Boolean(start || passed);
    if (!start) {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
        known ||= saved?.done?.length > 0 || saved?.extra?.length > 0;
        start = { ...emptyState(map, now), ...upgrade(saved ?? {}) };
      } catch { start = emptyState(map, now); }
    }
    const rows = new Set(mapOf(start!).nodes.map(node => node.id));
    start = { ...start!, done: start!.done.filter(id => rows.has(id)) };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(now);
    setState(start);
    setGuide(!known);
    let kept = handoff.record ?? NO_RECORD;
    handoff.record = undefined;
    if (kept === NO_RECORD) try { kept = { ...NO_RECORD, ...JSON.parse(localStorage.getItem('record') ?? 'null') }; } catch { /* nothing kept */ }
    const wanted = query.get('view');
    if (query.has('example')) {
      kept = { ...recordOf(readTranscript(EXAMPLE, { has: () => true })), professors: EXAMPLE_PROFESSORS };
      start = emptyState(map, now);
      setState(start);
      setExample(true);
    }
    setRecord(kept);
    // someone who comes back finds their own page first
    if (wanted === 'plan' || wanted === 'week' || wanted === 'check' || wanted === 'grades') setView(wanted);
    else if (kept.attempts.length > 0 && start.done.length > 0) setView('grades');
    if (query.has('example') || query.get('from') === 'transcript') {
      setGuide(false);
      void addAttempts(kept, start);
    }
    if (location.search) history.replaceState(null, '', location.pathname);
    if (passed) void addCourses(passed.split('_').map(code => code.replace(/(\d{4})$/, ' $1')), start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!today || example) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      if (state.done.length > 0) localStorage.setItem('last-plan', degree.id);
    } catch { /* private window: nothing is remembered */ }
  }, [state, today, example, storageKey, degree.id]);

  // what was done with a transcript is worth one read, not a place on the page
  useEffect(() => {
    if (view !== 'grades' || !message) return;
    const timer = setTimeout(() => setMessage(''), 12_000);
    return () => clearTimeout(timer);
  }, [view, message]);

  // UH's class list is only for the semesters ahead, so the map does not need it
  const needsOffered = view === 'plan' || view === 'week' || view === 'grades' || details !== null;
  useEffect(() => {
    if (needsOffered) loadOffered();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsOffered]);

  const needsAll = view === 'check' || view === 'week' || view === 'grades' || state.minors.length > 0 || state.second !== null || state.added.length > 0 || Object.keys(state.used).length > 0
    || (details !== null && !map.byId.get(details)?.item.options);
  useEffect(() => {
    if (!needsAll) return;
    loadCourses();
    loadGrades();
    loadMinors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAll]);

  // the page above grows when the courses arrive
  const settled = uhMinors !== null && allCourses !== null && allGrades !== null;
  useEffect(() => {
    if (jump !== 'ready' || !settled) return;
    const timer = setTimeout(() => {
      document.getElementById('minor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setJump('no');
    }, 60);
    return () => clearTimeout(timer);
  }, [jump, settled]);

  const needsDegrees = state.second !== null;
  useEffect(() => {
    if (needsDegrees) loadDegrees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsDegrees]);

  function keepRecord(next: StudentRecord) {
    setRecord(next);
    if (example) return;
    try {
      if (next === NO_RECORD) localStorage.removeItem('record');
      else localStorage.setItem('record', JSON.stringify(next));
    } catch { /* private window: nothing is remembered */ }
  }

  async function addCourses(codes: string[], from: PlanState = state, note = '', core: Record<string, string[]> = {}) {
    const catalog = await loadJson<Courses>('/data/courses.json').catch(() => courses);
    // the core areas on a transcript are the ones UH counted, so they win over the catalog's
    const all = { ...catalog, ...Object.fromEntries(Object.entries(core).filter(([code]) => code in catalog).map(([code, areas]) => [code, { ...catalog[code], core: areas }])) };
    const map = buildDegreeMap(withAdded(degree, from.added, all), all, from.choices, {}, from.used);
    const { rows, used, choices, half, extra } = markPassed(map, all, codes, new Set(from.done), from.used);
    setState({
      ...from,
      done: [...from.done, ...rows],
      choices: { ...from.choices, ...choices },
      used: { ...from.used, ...used },
      extra: [...new Set([...from.extra, ...extra])]
    });
    const slots = rows.filter(id => used[id]).map(id => `${used[id]} as ${map.byId.get(id)!.title}`);
    setMessage([
      note,
      rows.length > 0 ? `Marked ${plural(rows.length, 'row')} as passed${!note && slots.length > 0 && slots.length < 4 ? `, with ${list(slots)}` : ''}.` : 'Nothing new to mark.',
      ...half.map(({ code, missing }) => `${code} counts together with ${list(missing)}, so add that too.`),
      extra.length > 0 ? `This map has no room for ${list(extra)}. Ask your advisor how ${extra.length > 1 ? 'they count' : 'it counts'}.` : ''
    ].filter(Boolean).join(' '));
  }

  /** Marks courses from a pasted text. False when there are not enough to call it a transcript. */
  function addText(text: string, courseNames: CourseName[] | null = names, atLeast = 2): boolean {
    const transcript = readTranscript(text, courseNames ? new Set(courseNames.map(([code]) => code)) : { has: () => true });
    if (new Set(transcript.attempts.map(attempt => attempt.code)).size < atLeast) return false;
    const read = recordOf(transcript, record);
    if (transcript.attempts.some(attempt => attempt.grade)) keepRecord(read);
    void addAttempts(read, state);
    return true;
  }

  /** Marks what a transcript passed. Classes of this semester count as passed in the plan. */
  async function addAttempts(read: StudentRecord, from: PlanState) {
    const { attempts, plans = [] } = read;
    const { passed, taking, failed, dropped } = settle(attempts);
    const skipped = [...failed, ...dropped];
    const few = (codes: string[]) => codes.length > 3 ? `${codes.length} classes` : list(codes);
    const { state: base, others } = clearPassed(mapOf(from), from, new Set(attempts.map(attempt => attempt.code)));
    const named = minorsOf(read);
    const uhList = from.minors.length === 0 && named.length > 0 ? await loadJson<Minor[]>('/data/minors.json').catch(() => []) : [];
    const minors = from.minors.length > 0 ? from.minors : [...new Set(named.flatMap(name => minorNamed(uhList, name)?.id ?? []))];
    // two majors on the latest semester: the one that is not this page is the second
    const majors = !from.second && plans.length > 1 ? await loadJson<Degree[]>('/data/degrees.json').catch(() => []) : [];
    const second = from.second ?? plans.map(plan => guessMajor([plan], majors)).find(other => other && other.major !== degree.major)?.id ?? null;
    const start = startAfter(attempts.filter(attempt => attempt.status === 'taking').map(attempt => attempt.term), base);
    return addCourses([...passed, ...taking, ...timesAgain(map, attempts), ...others], { ...base, start, minors, second }, [
      taking.length > 0 ? `Counting ${few(taking)} in progress as passed.` : '',
      skipped.length > 0 ? `Left out ${few(skipped)}, failed or dropped.` : ''
    ].filter(Boolean).join(' '), Object.fromEntries(attempts.flatMap(({ code, core }) => core ? [[code, core]] : [])));
  }

  /** The map follows when a grade is corrected: a class that passed now fills its row, one that did not leaves it */
  function changeGrade(attempt: Attempt, grade: string | undefined | null) {
    const next = withGrade(record, record.attempts.indexOf(attempt), grade);
    keepRecord(next);
    const { passed, taking } = settle(next.attempts);
    const counted = [...passed, ...taking].includes(attempt.code);
    const row = map.nodes.find(node => done.has(node.id) && codesIn(node, state.used).includes(attempt.code));
    if (counted && !row) void addCourses([attempt.code]);
    else if (!counted) {
      const { [row?.id ?? '']: _, ...used } = state.used;
      update({ done: state.done.filter(id => id !== row?.id), used, extra: state.extra.filter(code => code !== attempt.code) });
      setMessage(row ? `${attempt.code} is no longer marked as passed.` : '');
    }
  }

  async function addTranscript(text: string): Promise<boolean> {
    const read = addText(text, await loadJson<CourseName[]>('/data/search.json'), 1);
    if (read) {
      setGuide(false);
      setView('grades');
    }
    return read;
  }

  /** Plans courses in open rows of the degree, and the rest on top of it */
  function planCourses(codes: string[]) {
    const { used, choices, extra } = placeCourses(codes, map, done, state.used, courses);
    update({ choices: { ...state.choices, ...choices }, used: { ...state.used, ...used }, added: [...new Set([...state.added, ...extra])] });
    setMessage(extra.length === 0 ? `${list(codes)} ${codes.length > 1 ? 'are' : 'is'} in your plan, with no extra credits.`
      : `${list(extra)} ${extra.length > 1 ? 'are' : 'is'} on top of your degree, since no open row is left for ${extra.length > 1 ? 'them' : 'it'}.`);
  }

  /** The state without some courses the student planned. Rows UH names stay. */
  function without(codes: string[]): Partial<PlanState> {
    const rows = new Set(codes.map(code => `+${code}`));
    const keep = ([id, code]: [string, string]) => done.has(id) || !codes.includes(code);
    return {
      used: Object.fromEntries(Object.entries(state.used).filter(keep)),
      added: state.added.filter(code => !codes.includes(code)),
      done: state.done.filter(id => !rows.has(id)),
      moves: Object.fromEntries(Object.entries(state.moves).filter(([id]) => !rows.has(id)))
    };
  }
  const isPlanned = (code: string) => state.added.includes(code) || Object.entries(state.used).some(([id, used]) => used === code && !done.has(id));

  /** Courses in the plan that only one program needs, so they go when it does */
  function onlyFor(wanted: (code: string) => boolean, rest: Pick<PlanState, 'minors' | 'second'>): string[] {
    const planned = [...new Set([...state.added, ...Object.values(state.used)])].filter(code => isPlanned(code) && wanted(code));
    const others = minors?.filter(minor => rest.minors.includes(minor.id)).flatMap(minor => minor.rules ?? []) ?? [];
    const second = secondCodes(rest.second);
    const route = capstoneRoute?.codes ?? [];
    return planned.filter(code => !others.some(rule => counts(rule, code)) && !second.has(code) && !route.includes(code));
  }
  /** The planned and passed courses a second major uses */
  function secondCodes(id: string | null): Set<string> {
    const other = degrees?.find(one => one.id === id);
    return new Set(other && allCourses ? secondState(other, everyCode, courses, waitingIn(map, state.used)).covered.flatMap(row => row.codes) : []);
  }

  function changeMinor(id: string, on: boolean) {
    const ids = on ? [...state.minors, id] : state.minors.filter(other => other !== id);
    const old = minors?.find(minor => minor.id === id);
    const gone = on ? [] : onlyFor(code => old?.rules?.some(rule => counts(rule, code)) ?? false, { minors: ids, second: state.second });
    const { [id]: _, ...own } = state.own;
    update({ ...without(gone), minors: ids, own: on ? state.own : own });
    setMessage('');
    if (on) track('minor', { minor: id });
  }

  function changeSecond(id: string | null) {
    const mine = secondCodes(state.second);
    update({ ...(id ? {} : without(onlyFor(code => mine.has(code), { minors: state.minors, second: null }))), second: id });
    setMessage('');
    if (id) track('second', { degree: id });
  }

  function changeRoute(route: Route, on: boolean) {
    update((on ? planRoute : dropRoute)(route, map, state));
    setMessage(on ? `${list(route.codes)} are in your plan as your capstone.` : '');
    if (on) track('capstone', { route: route.id });
  }

  /** Opens the checklist where minors, a second major and the capstone are */
  function showPrograms() {
    setDetails(null);
    // the heading above is swapped with a fade, and has its new height when the old one is gone
    setJump(view === 'check' ? 'ready' : 'waiting');
    show('check', false);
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

  function show(next: View, scroll = true) {
    setView(next);
    setGuide(false);
    setMessage('');
    if (next !== 'map') track(next, { degree: degree.id });
    if (scroll) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function share() {
    const url = `${location.origin}${location.pathname}?${toQuery(map, state)}${view === 'map' ? '' : `&view=${view}`}`;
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

  const auto = view !== 'map' ? planRest(map, done, state) : [];
  const spread = view !== 'map' ? spreadOut(map, done, auto, state.limit) : [];
  const heavyIn = (terms: PlannedTerm[]) => terms.filter(term => weightOf(map, term) === 'heavy');
  const peak = (terms: PlannedTerm[]) => Math.max(0, ...terms.map(term => loadIn(map, term)));
  const canSpread = heavyIn(auto).length > 0 && (heavyIn(spread).length < heavyIn(auto).length || peak(spread) < peak(auto) - 1);
  const base = state.spread ? spread : auto;
  const plan = applyMoves(map, base, state.moves, state.start);
  const moved = plan.some((term, t) => term.ids.join() !== base[t]?.ids.join());
  const wrong = troubles(map, done, plan);
  const heavyTerms = heavyIn(plan);
  const urgent = view === 'plan' || view === 'grades' ? cannotWait(map, plan) : undefined;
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
  /** The courses of a row that UH does not offer in a semester whose class list is out */
  const absent = (id: string, term: string) => {
    const offers = offered?.terms[term];
    return offers ? codesIn(map.byId.get(id)!, state.used).filter(code => !(code in offers)) : [];
  };
  const notOffered = plan.flatMap(term => term.ids.flatMap(id => absent(id, termName(term)).map(code => ({ id, code, term: termName(term) }))));
  const trouble = new Map([...notOffered.map(({ id, term }) => [id, `Not offered in ${term}`] as const), ...wrong.map(({ id, why }) => [id, why] as const)]);
  const listedTerms = plan.map(termName).filter(name => offered && name in offered.terms);
  const week = weekTerm && listedTerms.includes(weekTerm) ? weekTerm : listedTerms[0];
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
  const codes = passedRows.flatMap(id => codesIn(map.byId.get(id)!, state.used));

  // what the open side sheet needs: the courses for its row, and what the student has by that semester
  const row = details ? map.byId.get(details) : undefined;
  const place = plan.findIndex(term => details && term.ids.includes(details));
  const codesOf = (ids: string[]) => ids.filter(id => id !== details).flatMap(id => codesIn(map.byId.get(id)!, state.used));
  const have = new Set([...codesOf(passedRows), ...state.extra, ...plan.slice(0, Math.max(0, place)).flatMap(term => codesOf(term.ids))]);
  const beside = new Set(place < 0 ? [] : codesOf(plan[place].ids));
  const chosen = state.minors.flatMap(id => minors?.find(minor => minor.id === id) ?? []);
  const loadedMinors = minors !== null || state.minors.length === 0;
  /** What a row can hold, with only the parts of each minor that the rest of the plan leaves open */
  function slotOf(node: Node, used: Record<string, string>) {
    const others = (rows: Node[]) => rows.filter(other => other.id !== node.id).flatMap(other => codesIn(other, used));
    const waiting = unfinished(chosen, [...others(map.nodes.filter(other => done.has(other.id))), ...state.extra], others(map.nodes.filter(other => !done.has(other.id))), courses);
    return slotFor(node, courses, waiting.length > 0 || isCapstone(node) ? waiting : chosen, degree.major);
  }
  const fits = row && allCourses && allGrades && loadedMinors ? slotOf(row, state.used) : undefined;
  const taken = new Set(row && repeats(row) ? [] : [...codesOf(map.nodes.map(node => node.id)), ...state.extra]);
  const slot = fits && { ...fits, codes: fits.codes.filter(code => !taken.has(code)) };
  /** Puts a class in the open rows of a semester: one the student can take, with seats, where the fewest struggled */
  function fillOpen(ids: string[], term: string) {
    const offers = offered!.terms[term];
    const at = plan.findIndex(one => termName(one) === term);
    const codesAt = (rows: string[]) => rows.flatMap(id => codesIn(map.byId.get(id)!, state.used));
    const have = new Set([...codesAt(passedRows), ...state.extra, ...plan.slice(0, at).flatMap(one => codesAt(one.ids))]);
    const beside = new Set(codesAt(plan[at].ids));
    const taken = new Set([...codesAt(map.nodes.map(node => node.id)), ...state.extra]);
    const used = { ...state.used };
    const left: string[] = [];
    const subjects = new Set(map.nodes.flatMap(node => node.codes.map(code => code.split(' ')[0])));
    const forOthers = (code: string) => /non-science/i.test(courses[code].title) && subjects.has(code.split(' ')[0]);
    for (const id of ids) {
      const node = map.byId.get(id)!;
      const slot = slotOf(node, used);
      const ready = (code: string) => readyFor(code, courses, have, beside);
      const best = slot && sortCourses(slot.codes, 'easiest', courses, grades, ready, { wide: slot.wide, term, offered: offers }).find(code =>
        !taken.has(code) && !forOthers(code) && grades[code]?.counts && ready(code).state === 'ready' && codesIn(node, { [id]: code }).every(one => offers[one]?.[1] > 0));
      if (!best) { left.push(node.title); continue; }
      used[id] = best;
      taken.add(best);
    }
    update({ used });
    setMessage(left.length > 0 ? `Choose ${list(left)} yourself: I can't tell which classes count, or none has seats.` : '');
  }
  const forMinors = new Map(chosen.filter(minor => minor.rules).toReversed().flatMap(minor =>
    fillRules(minor, [...codes, ...state.extra], everyCode, courses).flatMap(part => part.uses.map(use => [use.code, `${minor.name} minor`] as const))));
  // what each added course is for, to say so on its card
  const second = degrees?.find(one => one.id === state.second);
  const forSecond = secondCodes(state.second);
  const tags = new Map(map.nodes.flatMap(node => {
    const code = state.used[node.id] ?? (node.item.added ? node.codes[0] : undefined);
    if (!code) return [];
    const what = capstoneRoute?.codes.includes(code) && (isCapstone(node) || node.item.added) ? 'your capstone'
      : forMinors.get(code) ?? (second && forSecond.has(code) ? `${second.major} major` : undefined);
    return what ? [[node.id, what] as const] : [];
  }));
  const hasCapstone = map.nodes.some(isCapstone);
  const covered = chosen.length > 0 || state.minors.length > 0 || state.second !== null || capstoneRoute !== undefined;
  const programs = [
    ...(capstoneRoute ? [{ key: 'capstone', name: 'Capstone', note: capstoneRoute.name.toLowerCase() }] : []),
    ...chosen.map(minor => {
      const left = minor.rules && allCourses ? leftOf(fillRules(minor, [...codes, ...state.extra], everyCode, courses)) : undefined;
      return { key: minor.id, name: `${minor.name} minor`, note: left === undefined ? 'add its courses' : left === 0 ? 'all planned' : `${left} credits to pick` };
    }),
    ...(second && allCourses ? [second].map(other => {
      const { left } = secondState(other, everyCode, courses, waitingIn(map, state.used));
      return { key: other.id, name: `${other.major}, ${other.degree}`, note: left === 0 ? 'all planned' : `${left} credits to add` };
    }) : [])
  ];
  const cores = passedRows.filter(id => !state.used[id]).flatMap(id => map.byId.get(id)!.item.core ?? []);

  return (
    <>
      <div className="planner" data-view={view} ref={top}>
        <div className="planner-bar">
          <div className="tabs" role="tablist" aria-label="View">
            {(Object.keys(TABS) as View[]).map(name => (
              <button key={name} type="button" role="tab" aria-selected={view === name} onClick={() => show(name)}>
                {view === name && <motion.span layoutId="tab" className="tab-mark" transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
                <span><span className="tab-first">{TABS[name][0]}</span><span className="tab-name">{TABS[name][1]}</span></span>
              </button>
            ))}
          </div>
          {view !== 'week' && <Combobox<CourseName> className="add-course" label="Add courses you passed" hideLabel
            placeholder="Add a course, or paste your transcript"
            find={text => findCourses(names ?? [], text)} keyOf={([code]) => code} onFocus={loadNames}
            empty={names ? 'No UH course matches that.' : 'Loading courses'}
            onPick={([code]) => addCourses([code])}
            onText={text => addText(text)}>
            {([code, title]) => <><b>{code}</b> {title}</>}
          </Combobox>}
          {view !== 'grades' && <div className="planner-actions">
            {view !== 'week' && <button type="button" className="button-quiet" onClick={share}>Share</button>}
            <button type="button" className="button-quiet" onClick={() => print()}>Print</button>
            {view !== 'week' && (done.size > 0 || state.extra.length > 0) && (
              <button type="button" className="button-quiet" onClick={() => {
                if (!confirm('This clears every course you marked and planned on this map. Continue?')) return;
                update({ done: [], used: {}, choices: {}, extra: [], minors: [], own: {}, second: null, added: [], moves: {}, spread: false, profs: {}, classes: {} });
                setMessage('');
                setGuide(view === 'map');
              }}>Clear</button>
            )}
          </div>}
        </div>

        <AnimatePresence mode="wait" initial={false} onExitComplete={() => setJump(old => old === 'waiting' ? 'ready' : old)}>
          {view === 'plan' ? (
            <motion.div key="plan" className="plan-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
              <h2>{last ? <>Done in <motion.span key={termName(last)} initial={{ opacity: 0, y: '.35em' }} animate={{ opacity: 1, y: 0 }}>{termName(last)}</motion.span></> : 'You have passed everything on this map'}</h2>
              <div className="settings">
                <label>Start in <Select value={termName(state.start)} options={startTerms(today ?? new Date(2026, 11, 1)).map(termName)}
                  extra={termName(state.start)} onChange={value => { const [season, year] = value.split(' '); update({ start: { season, year: Number(year) } as When }); }} /></label>
                <label>Take up to <Select value={String(state.limit)} options={CREDIT_LIMITS.map(String)} onChange={value => update({ limit: Number(value) })} /> credits a semester</label>
                <label>Summer classes <Select value={state.summers ? 'yes' : 'no'} options={['no', 'yes']} onChange={value => update({ summers: value === 'yes' })} /></label>
              </div>
              {!degree.entry && (
                <div className="programs-bar">
                  {programs.map(({ key, name, note }) => <button key={key} type="button" className="program-chip" onClick={showPrograms}><b>{name}</b> {note}</button>)}
                  {!covered && <p>{hasCapstone ? <><b>Your capstone isn&apos;t picked yet.</b> A minor counts as one.</> : 'Doing a minor or a second major?'}</p>}
                  <button type="button" className={covered ? 'link' : 'button-quiet'} onClick={showPrograms}>{covered ? 'Add another' : hasCapstone ? 'Pick a minor or capstone' : 'Add it to my plan'}</button>
                </div>
              )}
              {over && moved ? <p>{termName(over)} is over your {state.limit} credit limit.</p>
                : over && <p>{over.ids.length > 1 ? 'Some courses have to be taken together' : 'One course is bigger than your limit'}, so {termName(over)} goes over it.</p>}
            </motion.div>
          ) : view === 'grades' ? (
            <motion.div key="grades" className="plan-head" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
              {example && <p className="alert"><b>This is a made-up student.</b> <Link href="/my-grades">Use my own transcript</Link></p>}
            </motion.div>
          ) : view === 'check' ? (
            <motion.div key="check" className="plan-head" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
              <h2>{total === passedCredits ? 'Every credit is done' : `${total - passedCredits} credits to go`}</h2>
              <p className="planner-tip">{last ? `Your plan has you graduating after ${termName(last)}. This is what stands in between.` : 'Check the last steps below.'}</p>
            </motion.div>
          ) : view === 'week' ? (
            <motion.p key="week" className="planner-tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
              The real classes for the courses in your plan, with who teaches them and how their past students did.
            </motion.p>
          ) : guide ? (
            <Start key="start" terms={degree.terms.map(term => `Year ${term.year} ${term.season}`)} onNew={() => show('plan')} onClose={() => setGuide(false)}
              onTranscript={addTranscript}
              onRecord={record.attempts.length > 0 ? () => { setGuide(false); setView('grades'); void addAttempts(record, state); } : undefined}
              onThrough={term => { toggleAll(map.nodes.filter(node => node.term <= term).map(node => node.id)); setGuide(false); }} />
          ) : (
            <motion.p key="map" className="planner-tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
              Tap every course you&apos;ve passed. The ones with a red border are open to you next, and the arrows show what each one leads to.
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
            {notOffered.length > 0 && (
              <p role="status" className="plan-note">
                <b>{list(notOffered.slice(0, 4).map(({ code }) => code))}{notOffered.length > 4 ? ` and ${notOffered.length - 4} more` : ''} {notOffered.length > 1 ? 'are' : 'is'}n&apos;t on UH&apos;s class list for {notOffered.every(({ term }) => term === notOffered[0].term) ? notOffered[0].term : 'that semester'}.</b> Tap {notOffered.length > 1 ? 'one' : 'it'} to move it or pick another.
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
              {listedTerms.length > 0 && <button type="button" className="button" onClick={() => show('week')}>Pick classes for {listedTerms[0]}</button>}
              {moved && <button type="button" className="button-quiet" onClick={() => update({ moves: {} })}>Undo my moves</button>}
            </div>
            <p className="plan-note">Tap a course to see grades and professors, or to move it<span className="for-mouse">. You can drag it too</span>.</p>
          </div>
        )}

        {(view === 'map' || view === 'plan') && <CourseBoard map={map} columns={columns} states={states} used={state.used} profs={state.profs} choices={state.choices} tags={tags} urgent={urgent}
          trouble={trouble} label={view === 'map' ? `${degree.major} degree map` : 'My semester plan'}
          onCard={view === 'map' ? togglePassed : setDetails} onDetails={setDetails}
          onColumn={view === 'map' ? toggleAll : undefined} onMove={view === 'plan' ? move : undefined} />}

        {view === 'plan' && urgent!.size > 0 && (
          <p className="planner-tip">Courses marked &ldquo;Can&apos;t wait&rdquo; start the longest chain. Put one off and you finish later.</p>
        )}
        {state.extra.length > 0 && (
          <p className="planner-tip">Passed, but no room on this map: {list(state.extra)}.{' '}
            <button type="button" className="link" onClick={() => update({ extra: [] })}>Remove</button></p>
        )}
      </div>

      {view === 'grades' && today && (
        <MyGrades map={map} total={total} done={done} used={state.used} choices={state.choices} extra={state.extra} plan={plan} urgent={urgent!}
          areas={degree.entry ? [] : coreProgress(map, done, courses)} courses={courses} grades={grades} record={record}
          onOpen={setDetails} onPlan={() => show('plan')} onChecklist={() => show('check')} onText={addTranscript} onGrade={changeGrade}
          onRecord={change => keepRecord({ ...record, ...change })} onForget={() => keepRecord(NO_RECORD)} />
      )}

      {view === 'week' && today && (week ? (
        <MyWeek key={week} term={week} terms={listedTerms} onTerm={setWeekTerm} courses={courses} grades={grades} profs={state.profs}
          rows={plan.find(term => termName(term) === week)!.ids.map(id => ({ id, title: map.byId.get(id)!.title, codes: codesIn(map.byId.get(id)!, state.used), others: !map.byId.get(id)!.item.options || map.byId.get(id)!.item.options!.length > 1 }))}
          saved={state.classes} onSave={classes => update({ classes })} onDetails={setDetails} onFill={allCourses && allGrades && loadedMinors ? ids => fillOpen(ids, week) : undefined} finish={last && termName(last)} />
      ) : (
        <section className="week-none">
          {!offered ? <p>Loading classes</p> : plan.length === 0 ? <p>You have passed everything on this map, so there is no week to plan.</p> : (
            <>
              <h2>No class list for {termName(plan[0])} yet</h2>
              <p>UH has posted classes for {list(Object.keys(offered.terms))}. Your plan starts later, so there is nothing to pick from yet.</p>
              <button type="button" className="button" onClick={() => show('plan')}>Change when my plan starts</button>
            </>
          )}
        </section>
      ))}

      {view === 'check' && (
        <Checklist degree={degree} map={map} done={done} state={state} plan={plan} courses={courses} grades={grades} minors={minors} degrees={degrees}
          onDetails={setDetails} onPlan={() => show('plan')}
          programs={{
            onMinor: changeMinor, onOwn: (id: string, own: OwnList) => update({ own: { ...state.own, [id]: own } }), onSecond: changeSecond, onRoute: changeRoute, onAdd: planCourses, onDegrees: loadDegrees,
            onRemove: code => isPlanned(code) ? () => update(without([code])) : undefined
          }}
          onTick={id => update({ ticked: state.ticked.includes(id) ? state.ticked.filter(other => other !== id) : [...state.ticked, id] })} />
      )}

      <AnimatePresence>
        {view === 'grades' && message && (
          <motion.div className="toast" role="status" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <p>{message}</p>
            <button type="button" aria-label="Close" onClick={() => setMessage('')}><Icon name="close" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {view !== 'grades' && <div className="dock">
        <div className="dock-bar" role="progressbar" aria-label="Credits passed" aria-valuemin={0} aria-valuemax={total} aria-valuenow={passedCredits}>
          <motion.span animate={{ scaleX: passedCredits / total }} initial={false} transition={{ type: 'spring', stiffness: 160, damping: 26 }} />
        </div>
        <p aria-live="polite">
          <b>{passedCredits} of {total} credits.</b>{' '}
          <span>{message || (passedCredits === 0 ? view === 'map' ? 'Tap a course you have passed.' : 'This is the whole degree.'
            : view !== 'map' ? `${total - passedCredits} left.`
            : openCourses.length > 0 ? `Open next: ${openCourses.slice(0, 4).map(node => rowLabel(node, state.choices[node.id])).join(', ')}${openCourses.length > 4 ? ` and ${openCourses.length - 4} more` : ''}.` : '')}</span>
        </p>
        <div className="dock-actions">
          {view === 'map'
            ? <button type="button" className="button-light" onClick={() => show('plan')}>{done.size > 0 ? 'Plan the rest' : 'Plan it'}</button>
            : view === 'plan' ? <button type="button" className="button-light" onClick={() => show('check')}>What&apos;s left</button>
            : <button type="button" className="button-light" onClick={() => show('plan')}>See my plan</button>}
        </div>
      </div>}

      <DetailsDialog id={details} names={names} onNames={loadNames} credits={passedCredits} map={map} courses={courses} grades={grades}
        slot={slot} ready={code => readyFor(code, courses, have, beside)} minor={row && forMinor(row) ? chosen.find(one => !one.rules) : undefined} onMinor={row && forMinor(row) && state.minors.length === 0 && !degree.entry ? showPrograms : undefined}
        onCapstone={row && isCapstone(row) && !covered && !done.has(row.id) ? showPrograms : undefined}
        profs={state.profs} onProfessor={(code, name) => {
          const { [code]: _, ...rest } = state.profs;
          update({ profs: name ? { ...rest, [code]: name } : rest });
        }}
        week={row && place >= 0 && offered && termName(plan[place]) in offered.terms ? {
          term: termName(plan[place]), offered: offered.terms[termName(plan[place])], codes: plan[place].ids.flatMap(id => codesIn(map.byId.get(id)!, state.used)),
          saved: state.classes, onSave: classes => update({ classes })
        } : undefined}
        onWeek={() => { setWeekTerm(termName(plan[place])); setDetails(null); show('week'); }}
        why={details ? problemAt(wrong, details) : undefined}
        term={plan.filter(term => details && term.ids.includes(details)).map(termName)[0]}
        targets={(view === 'plan' || view === 'week') && details && !done.has(details) ? moveTargets(base, state.start).map(term => {
          const name = termName(term);
          const after = applyMoves(map, base, { ...state.moves, [details]: name }, state.start);
          return { name, why: problemAt(troubles(map, done, after), details) ?? (absent(details, name).length > 0 ? 'Not offered' : undefined) };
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

      {!degree.entry && <SwitchMajor current={degree} codes={[...codes, ...state.extra]} cores={cores} />}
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
