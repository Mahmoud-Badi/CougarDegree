import type { DegreeMap } from './degreeMap';
import { termName } from './names';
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
  start: When;
  limit: number;
  summers: boolean;
  /** Spread the hard courses out instead of keeping UH's order */
  spread: boolean;
  moves: Moves;
};

export const CREDIT_LIMITS = [6, 9, 12, 13, 14, 15, 16, 17, 18, 19, 21];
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
  return { done: [], used: {}, choices: {}, extra: [], start: upcomingTerm(today), limit: Math.min(18, Math.max(15, biggest)), summers: false, spread: false, moves: {} };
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
  query.set('s', `${state.start.season}${state.start.year}`);
  query.set('l', String(state.limit));
  if (state.summers) query.set('summer', '1');
  if (state.spread) query.set('even', '1');
  const moves = Object.entries(state.moves).filter(([id]) => !done.has(id));
  if (moves.length > 0) query.set('m', pairs(Object.fromEntries(moves)));
  return query.toString();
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
  const readCode = (text: string) => text.replace(/^([A-Z]{3,4})(\d{4})$/, '$1 $2');
  const isCode = (text: string) => /^[A-Z]{3,4} \d{4}$/.test(text);
  for (const [node, value] of pairs('u')) if (isCode(readCode(value))) state.used[node.id] = readCode(value);
  state.extra = (query.get('x') ?? '').split('_').map(readCode).filter(isCode);
  for (const [node, value] of pairs('c')) {
    if (Number(value) < (node.item.options?.length ?? 0)) state.choices[node.id] = Number(value);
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
