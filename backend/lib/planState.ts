import type { DegreeMap } from './degreeMap';
import { termName } from './names';
import { codesIn } from './passed';
import { termOrder } from './report';
import type { OwnList } from './minors';
import type { Moves, When } from './schedule';
import type { Season } from './types';

/** Everything a student enters. It is kept in the browser and can be put in a link. */
export type PlanState = {
  done: string[];
  /** The course used for a row, where the row does not say it */
  used: Record<string, string>;
  choices: Record<string, number>;
  /** Passed courses no row has room for */
  extra: string[];
  /** Ids of the minors and tracks */
  minors: string[];
  /** Course lists the student copied for minors that are only in UH's catalog */
  own: Record<string, OwnList>;
  /** Id of a second major or degree */
  second: string | null;
  /** Courses planned on top of the degree */
  added: string[];
  /** Things to do that the student ticked off. Not part of a link. */
  ticked: string[];
  start: When;
  limit: number;
  summers: boolean;
  /** Spread the hard courses out instead of keeping UH's order */
  spread: boolean;
  moves: Moves;
  /** The professor a student wants for a course. Not part of a link. */
  profs: Record<string, string>;
  /** The class picked for a course: its semester, then the class numbers. Not part of a link. */
  classes: Record<string, string[]>;
};

export const CREDIT_LIMITS = [6, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const SEASONS: Season[] = ['Spring', 'Summer', 'Fall'];

/** The next semester a student can still register for */
export function upcomingTerm(today: Date): When {
  const month = today.getMonth();
  const year = today.getFullYear();
  if (month === 0) return { season: 'Spring', year };
  return month < 8 ? { season: 'Fall', year } : { season: 'Spring', year: year + 1 };
}

/** Starts from the biggest semester on UH's own map, so a new student is offered UH's own order */
export function emptyState(map: DegreeMap, today: Date): PlanState {
  const terms = Object.values(Object.groupBy(map.nodes, node => node.term));
  const biggest = Math.max(...terms.map(nodes => nodes!.reduce((sum, node) => sum + node.credits, 0)));
  const empty = { done: [], used: {}, choices: {}, extra: [], minors: [], own: {}, second: null, added: [], ticked: [], spread: false, moves: {}, profs: {}, classes: {} };
  // a program that starts outside the fall runs in fixed steps, summers included
  const { season } = map.nodes[0];
  if (season !== 'Fall') return { ...empty, start: startTerms(today).find(term => term.season === season)!, limit: biggest, summers: true };
  return { ...empty, start: upcomingTerm(today), limit: Math.min(18, Math.max(15, biggest)), summers: false };
}

export function toQuery(map: DegreeMap, state: PlanState): string {
  const done = new Set(state.done);
  const place = new Map(map.nodes.map((node, i) => [node.id, i]));
  const query = new URLSearchParams();
  // one bit per row, five rows per character
  let bits = '';
  for (let i = 0; i < map.nodes.length; i += 5) {
    const value = map.nodes.slice(i, i + 5).reduce((sum, node, bit) => sum + (done.has(node.id) ? 1 << bit : 0), 0);
    bits += value.toString(32);
  }
  query.set('p', bits);
  const pairs = (entries: Record<string, string | number>) =>
    Object.entries(entries).map(([id, value]) => `${place.get(id)}.${String(value).replace(' ', '')}`).join('_');
  if (Object.keys(state.used).length > 0) query.set('u', pairs(state.used));
  if (Object.keys(state.choices).length > 0) query.set('c', pairs(state.choices));
  if (state.extra.length > 0) query.set('x', state.extra.join('_').replaceAll(' ', ''));
  if (state.minors.length > 0) query.set('n', state.minors.join('_'));
  if (state.second) query.set('d', state.second);
  const own = Object.entries(state.own).filter(([id]) => state.minors.includes(id));
  if (own.length > 0) query.set('o', own.map(([id, { hours, codes }]) => [id, hours, ...codes].join('.')).join('_').replaceAll(' ', ''));
  if (state.added.length > 0) query.set('a', state.added.join('_').replaceAll(' ', ''));
  query.set('s', `${state.start.season}${state.start.year}`);
  query.set('l', String(state.limit));
  if (state.summers) query.set('summer', '1');
  if (state.spread) query.set('even', '1');
  const moves = Object.entries(state.moves).filter(([id]) => !done.has(id));
  if (moves.length > 0) query.set('m', pairs(Object.fromEntries(moves)));
  return query.toString();
}

const readCode = (text: string) => text.replace(/^([A-Z]{3,4})(\d{4})$/, '$1 $2');
const isCode = (text: string) => /^[A-Z]{3,4} \d{4}$/.test(text);
const codeList = (text: string | null) => [...new Set((text ?? '').split('_').map(readCode).filter(isCode))];

/** Courses on top of the degree. They are rows too, so the map has to have them before the rest of a link is read. */
export const addedIn = (query: URLSearchParams) => codeList(query.get('a')).slice(0, 60);

const isId = (text: string) => /^[a-z0-9-]{1,80}$/.test(text);

/** Plans from before a student could have more than one minor */
export function upgrade(saved: Record<string, unknown>): Record<string, unknown> {
  const { minor, ...rest } = saved;
  return typeof minor === 'string' && !('minors' in rest) ? { ...rest, minors: [minor] } : rest;
}

/** Reads a shared link. Anything that does not fit this degree is dropped. */
export function fromQuery(map: DegreeMap, query: URLSearchParams, today: Date): PlanState | null {
  const bits = query.get('p');
  if (!bits || !/^[0-9a-v]+$/.test(bits)) return null;
  const state = emptyState(map, today);
  state.done = map.nodes.filter((_, i) => parseInt(bits[Math.floor(i / 5)] ?? '0', 32) >> (i % 5) & 1).map(node => node.id);
  const pairs = (name: string) => (query.get(name) ?? '').split('_').flatMap(pair => {
    const [i, value] = pair.split('.');
    const node = map.nodes[Number(i)];
    return value && node ? [[node, value] as const] : [];
  });
  for (const [node, value] of pairs('u')) if (isCode(readCode(value))) state.used[node.id] = readCode(value);
  state.extra = codeList(query.get('x'));
  state.added = addedIn(query);
  for (const [node, value] of pairs('c')) {
    if (Number(value) < (node.item.options?.length ?? 0)) state.choices[node.id] = Number(value);
  }
  state.minors = [...new Set((query.get('n') ?? '').split('_').filter(isId))].slice(0, 5);
  const second = query.get('d');
  if (second && isId(second)) state.second = second;
  for (const list of (query.get('o') ?? '').split('_')) {
    const [id, hours, ...codes] = list.split('.');
    const found = codes.map(readCode).filter(isCode).slice(0, 80);
    if (state.minors.includes(id) && /^\d{1,2}$/.test(hours) && found.length > 0) state.own[id] = { hours: Number(hours), codes: found };
  }
  const start = query.get('s')?.match(/^(Spring|Summer|Fall)(20\d\d)$/);
  if (start) state.start = { season: start[1] as Season, year: Number(start[2]) };
  const limit = Number(query.get('l'));
  if (CREDIT_LIMITS.includes(limit)) state.limit = limit;
  state.summers = query.get('summer') === '1';
  state.spread = query.get('even') === '1';
  for (const [node, value] of pairs('m')) {
    const term = value.match(/^(Spring|Summer|Fall)(20\d\d)$/);
    if (term) state.moves[node.id] = termName({ season: term[1] as Season, year: Number(term[2]) });
  }
  return state;
}

/** The plan starts after the semester a student is registered for */
export function startAfter(taking: (string | undefined)[], { start, summers }: Pick<PlanState, 'start' | 'summers'>): When {
  const last = taking.flatMap(term => term ?? []).sort((a, b) => termOrder(b) - termOrder(a))[0];
  if (!last || termOrder(last) < termOrder(termName(start))) return start;
  const [season, year] = last.split(' ');
  if (season === 'Fall') return { season: 'Spring', year: Number(year) + 1 };
  return { season: season === 'Spring' && summers ? 'Summer' : 'Fall', year: Number(year) };
}

/**
 * Takes the passed courses off the map, so a new transcript finds the best rows for all of them again.
 * Returns the ones the transcript does not mention, to put back. Plans for open rows stay.
 */
export function clearPassed(map: DegreeMap, state: PlanState, mentioned: ReadonlySet<string>): { state: PlanState; others: string[] } {
  const done = new Set(state.done);
  const named = map.nodes.filter(node => done.has(node.id) && codesIn(node, state.used).length > 0);
  const cleared = new Set(named.map(node => node.id));
  return {
    state: { ...state, done: state.done.filter(id => !cleared.has(id)), used: Object.fromEntries(Object.entries(state.used).filter(([id]) => !cleared.has(id))), extra: [] },
    others: [...new Set([...named.flatMap(node => state.used[node.id] ? [state.used[node.id]] : node.codes), ...state.extra])].filter(code => !mentioned.has(code))
  };
}

/** Terms offered in the "start in" menu */
export function startTerms(today: Date, count = 7): When[] {
  const terms: When[] = [];
  const first = upcomingTerm(today);
  for (let i = SEASONS.indexOf(first.season), year = first.year; terms.length < count; i++) {
    if (i === SEASONS.length) { i = 0; year++; }
    terms.push({ season: SEASONS[i], year });
  }
  return terms;
}
