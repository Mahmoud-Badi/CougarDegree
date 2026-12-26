import type { DegreeMap, Node } from './degreeMap';
import type { Season } from './types';

export type When = { season: Season; year: number };
export type Options = { start: When; limit: number; summers: boolean };
export type PlannedTerm = When & { ids: string[]; credits: number };

type Order = (a: Node, b: Node) => number;

export const SUMMER_LIMIT = 6;
const FULL_TIME = 12;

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
  search: for (const slack of [0, 15, 30]) {
    for (const chainWeight of [0, 1, .5, 2, 4, 50]) {
      for (const sizeWeight of [0, 1, -1, 3]) {
        const rank = (node: Node) => node.term - chainWeight * map.chain.get(node.id)! - sizeWeight * node.credits;
        const order: Order = (a, b) => rank(a) - rank(b) || a.term - b.term;
        const plan = pack(map, done, left, options, options.limit, order, slack);
        if (!best || plan.length < best.plan.length) best = { plan, order, slack };
        if (best.plan.length <= fewest) break search;
      }
    }
  }
  const { plan, order, slack } = best!;
  if (official && official.length <= plan.length) return official;

  // the lowest load that still finishes in the same number of semesters
  for (let load = Math.max(FULL_TIME, Math.ceil(total / plan.length)); load < options.limit; load++) {
    const even = pack(map, done, left, options, load, order, slack);
    if (even.length <= plan.length) return even;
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
    if (season !== when.season || credits > limit || (!whole && credits < FULL_TIME)) return null;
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

  for (let when = start; waiting.length > 0; when = nextTerm(when, summers)) {
    const term: Node[] = [];
    const limit = when.season === 'Summer' ? Math.min(SUMMER_LIMIT, load) : load;
    const has = (id: string, group: Node[]) => term.some(node => node.id === id) || group.some(node => node.id === id);
    const used = () => term.reduce((sum, node) => sum + node.credits, 0);

    // The row with whatever it has to be taken together with, or null if something must come first
    const bundle = (node: Node, group: Node[] = []): Node[] | null => {
      if (node.standing > earned || node.level - slack > earned) return null;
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
      // one row alone is over the limit, or only rows that wait for each other are left
      take(waiting.map(node => bundle(node)).find(Boolean) ?? [waiting[0]]);
    }

    term.sort((a, b) => a.term - b.term || a.id.localeCompare(b.id, undefined, { numeric: true }));
    plan.push({ ...when, ids: term.map(node => node.id), credits: used() });
    term.forEach(node => passed.add(node.id));
    earned += used();
  }
  return plan;
}

/** Rows whose chain is as long as the time left: putting one off moves graduation */
export function cannotWait(map: DegreeMap, plan: PlannedTerm[]): Set<string> {
  const terms = plan.filter(term => term.season !== 'Summer');
  return new Set(terms.flatMap((term, i) =>
    term.ids.filter(id => map.chain.get(id)! > 1 && map.chain.get(id)! >= terms.length - i)));
}
