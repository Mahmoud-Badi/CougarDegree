import type { DegreeMap, Node } from './degreeMap';
import { sum, weigh, type Weight } from './grades';
import { termName } from './names';
import type { Season } from './types';

export type When = { season: Season; year: number };
export type Options = { start: When; limit: number; summers: boolean };
export type PlannedTerm = When & { ids: string[]; credits: number };
/** Rows a student put in a semester by hand, as "Fall 2027" */
export type Moves = Record<string, string>;

type Order = (a: Node, b: Node) => number;

export const SUMMER_LIMIT = 6;
const FULL_TIME = 12;

const SEASONS: Season[] = ['Spring', 'Summer', 'Fall'];
/** Puts semesters in order of time */
export const timeOf = ({ season, year }: When) => year * 3 + SEASONS.indexOf(season);
const endOf = (plan: PlannedTerm[]) => plan.length > 0 ? timeOf(plan.at(-1)!) : 0;

/** Whether the courses of a row usually run in that season */
export const runsIn = (node: Node, season: Season) =>
  season === 'Summer' ? !node.noSummer : !node.only || node.only === season;

export function nextTerm({ season, year }: When, summers: boolean): When {
  if (season === 'Fall') return { season: 'Spring', year: year + 1 };
  if (season === 'Spring' && summers) return { season: 'Summer', year };
  return { season: 'Fall', year };
}

/**
 * Plans the rows that are left. UH's own semesters are kept when they still fit.
 * Otherwise the rows are packed again into as few semesters as the prerequisites
 * and the credit limit allow, with the load spread evenly.
 */
export function planRest(map: DegreeMap, done: ReadonlySet<string>, options: Options): PlannedTerm[] {
  const left = map.nodes.filter(node => !done.has(node.id));
  if (left.length === 0) return [];

  const official = keepOfficialTerms(map, left, options);
  const total = left.reduce((sum, node) => sum + node.credits, 0);
  // No plan can be shorter than this
  const fewest = Math.max(Math.ceil(total / options.limit), ...left.map(node => map.chain.get(node.id)!));

  // Which row goes first decides how well the semesters fill up, so try several orders and keep the shortest plan
  let best: { plan: PlannedTerm[]; order: Order; slack: number } | null = null;
  // a course that runs once a year costs a whole year when its semester is full, so also try those first
  const yearly = left.some(node => node.only) ? [0, 6] : [0];
  search: for (const onlyWeight of yearly) {
    for (const slack of [0, 15, 30]) {
      for (const chainWeight of [0, 1, .5, 2, 4, 50]) {
        for (const sizeWeight of [0, 1, -1, 3]) {
          const rank = (node: Node) => node.term - chainWeight * map.chain.get(node.id)! - sizeWeight * node.credits - (node.only ? onlyWeight : 0);
          const order: Order = (a, b) => rank(a) - rank(b) || a.term - b.term;
          const plan = pack(map, done, left, options, options.limit, order, slack);
          if (!best || endOf(plan) < endOf(best.plan)) best = { plan, order, slack };
          if (best.plan.length <= fewest) break search;
        }
      }
    }
  }
  const { plan, order, slack } = best!;
  if (official && endOf(official) <= endOf(plan)) return official;

  // the lowest load that still finishes in the same number of semesters
  for (let load = Math.max(FULL_TIME, Math.ceil(total / plan.length)); load < options.limit; load++) {
    const even = pack(map, done, left, options, load, order, slack);
    if (endOf(even) <= endOf(plan)) return even;
  }
  return plan;
}

/** UH's semesters without the passed rows, or null when they no longer make sense */
function keepOfficialTerms(map: DegreeMap, left: Node[], { start, limit, summers }: Options): PlannedTerm[] | null {
  const plan: PlannedTerm[] = [];
  let when = start;
  for (const term of [...new Set(left.map(node => node.term))].sort((a, b) => a - b)) {
    const nodes = left.filter(node => node.term === term);
    const credits = nodes.reduce((sum, node) => sum + node.credits, 0);
    const { season } = nodes[0];
    if (when.season === 'Summer' && season !== 'Summer') when = nextTerm(when, summers);
    const whole = nodes.length === map.nodes.filter(node => node.term === term).length;
    if (season !== when.season || credits > limit || (!whole && credits < FULL_TIME) || nodes.some(node => !runsIn(node, when.season))) return null;
    plan.push({ ...when, ids: nodes.map(node => node.id), credits });
    when = nextTerm(when, summers);
  }
  return plan;
}

/** Fills one semester after another with the first rows, in the given order, that are ready */
function pack(map: DegreeMap, done: ReadonlySet<string>, left: Node[], { start, summers }: Options, load: number,
  order: Order, slack: number): PlannedTerm[] {
  const passed = new Set(done);
  const waiting = [...left].sort(order);
  const plan: PlannedTerm[] = [];
  let earned = map.nodes.reduce((sum, node) => sum + (done.has(node.id) ? node.credits : 0), 0);
  let skipped = false;
  let strict = true; // false when a row has to go in a season it does not usually run in

  for (let when = start; waiting.length > 0; when = nextTerm(when, summers)) {
    const term: Node[] = [];
    const limit = when.season === 'Summer' ? Math.min(SUMMER_LIMIT, load) : load;
    const has = (id: string, group: Node[]) => term.some(node => node.id === id) || group.some(node => node.id === id);
    const used = () => term.reduce((sum, node) => sum + node.credits, 0);

    // The row with whatever it has to be taken together with, or null if something must come first
    const bundle = (node: Node, group: Node[] = []): Node[] | null => {
      if (node.standing > earned || node.level - slack > earned || (strict && !runsIn(node, when.season))) return null;
      let taken = [...group, node];
      for (const need of node.needs) {
        if (need.some(n => passed.has(n.node) || (n.together && has(n.node, taken)))) continue;
        const partner = need.filter(n => n.together)
          .map(n => bundle(map.byId.get(n.node)!, taken)).find(Boolean);
        if (!partner) return null;
        taken = partner;
      }
      return taken;
    };
    const take = (group: Node[]) => {
      for (const node of group) waiting.splice(waiting.indexOf(node), 1);
      term.push(...group);
    };

    for (let added = true; added;) {
      added = false;
      for (const node of waiting) {
        const group = bundle(node);
        if (!group || used() + group.reduce((sum, n) => sum + n.credits, 0) > limit) continue;
        take(group);
        added = true;
        break;
      }
    }
    if (term.length === 0) {
      if (when.season === 'Summer') continue;
      // everything left may run in the other season only, so this semester stays empty
      if (!skipped && waiting.some(node => !runsIn(node, when.season))) {
        skipped = true;
        continue;
      }
      strict = false;
      // one row alone is over the limit, or only rows that wait for each other are left
      take(waiting.map(node => bundle(node)).find(Boolean) ?? [waiting[0]]);
    }

    term.sort((a, b) => a.term - b.term || a.id.localeCompare(b.id, undefined, { numeric: true }));
    plan.push({ ...when, ids: term.map(node => node.id), credits: used() });
    term.forEach(node => passed.add(node.id));
    earned += used();
    skipped = false;
    strict = true;
  }
  return plan;
}

export type Trouble = { id: string; why: string };

/** What is wrong with a plan. The planner's own plans have no trouble, but a row moved by hand can. */
export function troubles(map: DegreeMap, done: ReadonlySet<string>, plan: PlannedTerm[]): Trouble[] {
  const place = new Map(plan.flatMap((term, t) => term.ids.map(id => [id, t] as const)));
  const name = (id: string) => {
    const node = map.byId.get(id)!;
    return node.codes.join(' + ') || node.title;
  };
  let earned = sum(map.nodes.filter(node => done.has(node.id)).map(node => node.credits));
  return plan.flatMap((term, t) => {
    const found = term.ids.flatMap((id): Trouble[] => {
      const node = map.byId.get(id)!;
      const late = node.needs.find(need => !need.some(n => done.has(n.node) || (n.together ? place.get(n.node)! <= t : place.get(n.node)! < t)));
      if (late) return [{ id, why: `Needs ${name(late[0].node)} first` }];
      if (!runsIn(node, term.season)) return [{ id, why: term.season === 'Summer' ? 'Rarely runs in summer' : `Only runs in ${node.only!.toLowerCase()}` }];
      if (node.standing > earned) return [{ id, why: `Needs ${node.standing} credits first` }];
      return [];
    });
    earned += term.credits;
    return found;
  });
}

export const loadIn = (map: DegreeMap, term: PlannedTerm) => sum(term.ids.map(id => map.byId.get(id)!.load));
export const weightOf = (map: DegreeMap, term: PlannedTerm): Weight => weigh(loadIn(map, term), term.season);

const byPlace = (map: DegreeMap) => (a: string, b: string) => map.byId.get(a)!.term - map.byId.get(b)!.term || a.localeCompare(b, undefined, { numeric: true });
const withRows = (map: DegreeMap, term: When, ids: string[]): PlannedTerm =>
  ({ season: term.season, year: term.year, ids: ids.sort(byPlace(map)), credits: sum(ids.map(id => map.byId.get(id)!.credits)) });

/**
 * Spreads the hard courses out without moving graduation. It keeps moving one row, or swapping two,
 * as long as that evens out the semesters and breaks no rule.
 */
export function spreadOut(map: DegreeMap, done: ReadonlySet<string>, start: PlannedTerm[], limit: number): PlannedTerm[] {
  let plan = start;
  const allowed = troubles(map, done, start).length;
  // a summer is about half a semester, so its load counts double
  const scale = (term: When) => term.season === 'Summer' ? 2 : 1;
  const most = (term: PlannedTerm) => Math.max(term.season === 'Summer' ? Math.min(SUMMER_LIMIT, limit) : limit, term.credits);
  const least = (term: PlannedTerm) => term.season === 'Summer' ? 1 : Math.min(FULL_TIME, term.credits);

  for (let round = 0; round < 60; round++) {
    const loads = plan.map(term => loadIn(map, term));
    const cost = (t: number, load: number) => (load * scale(plan[t])) ** 2 / scale(plan[t]);
    const steps: { gain: number; a: number; b: number; from: string; to?: string }[] = [];
    for (let a = 0; a < plan.length; a++) {
      for (let b = 0; b < plan.length; b++) {
        if (a === b) continue;
        for (const from of plan[a].ids) {
          for (const to of [undefined, ...(a < b ? plan[b].ids : [])]) {
            const x = map.byId.get(from)!;
            const y = to === undefined ? undefined : map.byId.get(to)!;
            const credits = x.credits - (y?.credits ?? 0);
            const [inA, inB] = [plan[a].credits - credits, plan[b].credits + credits];
            if (inA > most(plan[a]) || inA < least(plan[a]) || inB > most(plan[b]) || inB < least(plan[b])) continue;
            const load = x.load - (y?.load ?? 0);
            const gain = cost(a, loads[a]) + cost(b, loads[b]) - cost(a, loads[a] - load) - cost(b, loads[b] + load);
            if (gain > 1) steps.push({ gain, a, b, from, to });
          }
        }
      }
    }
    steps.sort((x, y) => y.gain - x.gain);
    const step = steps.find(({ a, b, from, to }) => {
      const changed = plan.map((term, t) =>
        t === a ? withRows(map, term, [...term.ids.filter(id => id !== from), ...(to ? [to] : [])])
          : t === b ? withRows(map, term, [...term.ids.filter(id => id !== to), from]) : term);
      if (troubles(map, done, changed).length > allowed || !keepsLevel(map, done, changed)) return false;
      plan = changed;
      return true;
    });
    if (!step) break;
  }
  return plan;
}

/** Upper level rows stay out of the first semesters here too */
function keepsLevel(map: DegreeMap, done: ReadonlySet<string>, plan: PlannedTerm[]): boolean {
  let earned = sum(map.nodes.filter(node => done.has(node.id)).map(node => node.credits));
  return plan.every(term => {
    const fine = term.ids.every(id => map.byId.get(id)!.level - 15 <= earned);
    earned += term.credits;
    return fine;
  });
}

/** Puts rows where the student wants them and leaves the others alone */
export function applyMoves(map: DegreeMap, plan: PlannedTerm[], moves: Moves, start: When): PlannedTerm[] {
  const terms = new Map(plan.map(term => [termName(term), { ...term, ids: [...term.ids] }]));
  for (const term of plan) {
    for (const id of term.ids) {
      const [season, year] = (moves[id] ?? '').split(' ');
      const to = { season: season as Season, year: Number(year) };
      if (!moves[id] || moves[id] === termName(term) || timeOf(to) < timeOf(start)) continue;
      const from = terms.get(termName(term))!;
      from.ids = from.ids.filter(other => other !== id);
      if (!terms.has(moves[id])) terms.set(moves[id], { ...to, ids: [], credits: 0 });
      terms.get(moves[id])!.ids.push(id);
    }
  }
  return [...terms.values()].filter(term => term.ids.length > 0)
    .sort((a, b) => timeOf(a) - timeOf(b)).map(term => withRows(map, term, term.ids));
}

/** Semesters a row can be moved to: all of the plan's, the summers between them, and one more at the end */
export function moveTargets(plan: PlannedTerm[], start: When): When[] {
  const targets: When[] = [];
  const end = endOf(plan);
  for (let when = start; ; when = nextTerm(when, true)) {
    targets.push({ season: when.season, year: when.year });
    if (timeOf(when) > end && when.season !== 'Summer') return targets;
  }
}

/** Rows whose chain is as long as the time left: putting one off moves graduation */
export function cannotWait(map: DegreeMap, plan: PlannedTerm[]): Set<string> {
  const terms = plan.filter(term => term.season !== 'Summer');
  return new Set(terms.flatMap((term, i) =>
    term.ids.filter(id => map.chain.get(id)! > 1 && map.chain.get(id)! >= terms.length - i)));
}
