import { loadOf, rateOf, type GradesByCourse } from './grades';
import type { Courses, Degree, Item, Season } from './types';

/** A prerequisite: one of these rows has to come first (or in the same semester, if together) */
export type Need = { node: string; together: boolean }[];

export type Node = {
  id: string;
  item: Item;
  /** Position in UH's order: which term of the map, and which season */
  term: number;
  season: Season;
  /** The courses taken for this row, empty for a slot */
  codes: string[];
  title: string;
  credits: number;
  needs: Need[];
  /** Credits that must be finished before this row, from the catalog */
  standing: number;
  /** Credits UH expects by then: keeps upper level rows out of the first semesters */
  level: number;
  /** The only season its courses run in, unless UH's map says otherwise */
  only?: 'Fall' | 'Spring';
  /** Nothing on record says it runs in summer */
  noSummer: boolean;
  /** Share of past students who struggled, or null when unknown */
  rate: number | null;
  /** Credits weighted by how hard past students found it */
  load: number;
};

export type DegreeMap = {
  nodes: Node[];
  byId: Map<string, Node>;
  /** Rows that depend directly on a row */
  opens: Map<string, string[]>;
  /** Semesters from this row to the end of its longest chain, including itself */
  chain: Map<string, number>;
};

/** Rows taken again and again in order, such as ensembles or foreign language courses */
function series(item: Item): string | null {
  const title = item.title ?? '';
  if (/foreign language/i.test(title) && !/ or /i.test(title)) return 'language';
  if (/senior sequence/i.test(title)) return 'sequence';
  // UH writes the same lessons as "12xx/13xx", "12/13xx", "(1 hr)" and "(1hr)"
  const lessons = title.match(/applied (lessons|composition)/i);
  if (lessons) return `${lessons[0].toLowerCase()}${/jazz/i.test(title) ? ' jazz' : ''}`;
  const repeated = title.match(/^MUSI \d\dxx/);
  if (repeated) return repeated[0];
  return item.options?.length === 1 ? item.options[0].join('+') : null;
}

const NUMERALS = ['I', 'II', 'III', 'IV'];

/** "Anatomy and Physiology II (lecture)" is part 2 of "anatomy and physiology (lecture)" */
function partOf(title: string): { name: string; part: number } | null {
  const found = title.match(/^(.*?)\s+(I{1,3}|IV)\b(.*)$/);
  return found && { name: (found[1] + found[3]).toLowerCase(), part: NUMERALS.indexOf(found[2]) + 1 };
}

/** Upper level rows, and courses whose prerequisites are not in the catalog data */
const isUpperLevel = (item: Item, codes: string[], courses: Courses) => codes.length > 0
  ? codes.some(code => code.split(' ')[1] >= '3000' || courses[code]?.year === 'map')
  : /advanced|upper|[345](000|\d?X)|\d{2}xx|approved|technical|capstone|track|concentration/i.test(item.title ?? '') && !/1000|[12]\dxx|natural science/i.test(item.title ?? '');

/**
 * Rows such as "ACCT 3367 or 3366" next to "ACCT 3368 or 3367": picks options so that no course is
 * planned twice, starting with the row that has the fewest left. Falls back to the first option.
 */
function pickOptions(rows: { id: string; item: Item }[], choices: Record<string, number>): Map<string, number> {
  const picked = new Map(rows.filter(({ id }) => id in choices).map(({ id }) => [id, choices[id]]));
  const used = new Set(rows.flatMap(({ id, item }) =>
    item.options?.length === 1 ? item.options[0] : picked.has(id) ? item.options?.[picked.get(id)!] ?? [] : []));
  const waiting = rows.filter(({ id, item }) => (item.options?.length ?? 0) > 1 && !picked.has(id));
  const free = (item: Item) => item.options!.flatMap((codes, i) => codes.some(code => used.has(code)) ? [] : [i]);
  while (waiting.length > 0) {
    const next = waiting.reduce((a, b) => free(b.item).length < free(a.item).length ? b : a);
    const option = free(next.item)[0] ?? 0;
    picked.set(next.id, option);
    next.item.options![option].forEach(code => used.add(code));
    waiting.splice(waiting.indexOf(next), 1);
  }
  return picked;
}

/** The degree with courses the student takes on top of it. They go last, and the plan finds their place. */
export function withAdded(degree: Degree, added: string[], courses: Courses): Degree {
  if (added.length === 0) return degree;
  const items = added.map((code): Item => ({ credits: courses[code]?.credits || Number(code.split(' ')[1][1]) || 3, options: [[code]], added: true }));
  return { ...degree, terms: degree.terms.map((term, t) => t === degree.terms.length - 1 ? { ...term, items: [...term.items, ...items] } : term) };
}

/**
 * Turns a degree into a graph. `choices` holds the picked option of rows that offer several,
 * `used` the course a student picked for an open row.
 */
export function buildDegreeMap(degree: Degree, courses: Courses, choices: Record<string, number> = {},
  grades: GradesByCourse = {}, used: Record<string, string> = {}): DegreeMap {
  const rows = degree.terms.flatMap(({ season, items }, term) => items.map((item, i) => ({ id: item.added ? `+${item.options![0][0]}` : `${term}-${i}`, item, term, season })));
  const picked = pickOptions(rows, choices);
  const nodes: Node[] = rows.map(({ id, item, term, season }) => {
    const codes = item.options?.[picked.get(id) ?? 0] ?? item.options?.[0] ?? [];
    const taken = used[id] ? [used[id]] : codes;
    const only = taken.map(code => grades[code]?.only).find(Boolean);
    const node: Node = {
      id, item, term, season, codes,
      title: item.title ?? codes.map(code => courses[code]?.title ?? code).join(' + '),
      credits: item.credits,
      needs: [],
      standing: 0,
      level: 0,
      only: only === season || used[id] || item.added ? only : undefined,
      noSummer: (season !== 'Summer' || item.added === true) && taken.some(code => grades[code] && !grades[code].summer),
      rate: null,
      load: 0
    };
    node.rate = rateOf(node, grades, used[id]);
    node.load = loadOf(node.credits, node.rate);
    return node;
  });
  const byId = new Map(nodes.map(node => [node.id, node]));

  /** What a row stands for: the course a student put there, or else the ones UH names */
  const takenIn = (node: Node) => used[node.id] ? [used[node.id]] : node.codes;

  const rowOf = new Map<string, Node>(); // the row that holds a course, or else the first one that can
  for (const node of nodes) for (const code of takenIn(node)) if (!rowOf.has(code)) rowOf.set(code, node);
  for (const node of nodes) {
    for (const code of node.item.options?.flat() ?? []) if (!rowOf.has(code)) rowOf.set(code, node);
  }

  const creditsBefore = degree.terms.map((_, t) =>
    nodes.filter(node => node.term < t).reduce((sum, node) => sum + node.credits, 0));

  const lastOf = new Map<string, Node>();
  for (const node of nodes) {
    for (const code of takenIn(node)) {
      const course = courses[code];
      course?.needs?.forEach((group, i) => {
        const loose = degree.loose?.[code]?.[i];
        const rows = group.map(entry => ({ row: rowOf.get(entry.replace('~', '')), together: entry.endsWith('~') || loose === 'together' }));
        const need = rows.flatMap(({ row, together }) => row && row !== node ? [{ node: row.id, together }] : []);
        // skip what is not on this map, what the row itself covers, and what UH's own order ignores
        if (need.length > 0 && loose !== 'any' && !rows.some(({ row }) => row === node)) node.needs.push(need);
      });
      // the catalog sometimes lists nothing for the second part of a sequence
      const second = !course?.needs && partOf(course?.title ?? '');
      const first = second && second.part > 1 && nodes.find(other => other.term < node.term && takenIn(other).some(c => {
        const part = partOf(courses[c]?.title ?? '');
        return part?.name === second.name && part.part === second.part - 1;
      }));
      if (first) node.needs.push([{ node: first.id, together: false }]);
      if (course?.standing) node.standing = Math.max(node.standing, Math.min(course.standing, creditsBefore[node.term]));
    }
    // With nothing that has to come first, keep it within about a semester of the place UH gives it
    if (node.needs.every(need => need.some(n => n.together)) && isUpperLevel(node.item, node.codes, courses)) node.level = node.item.added ? Math.min(45, creditsBefore[node.term]) : Math.max(0, creditsBefore[node.term] - 15);
    const key = series(node.item);
    const previous = key && lastOf.get(key);
    if (previous) node.needs.push([{ node: previous.id, together: previous.term === node.term }]);
    if (key) lastOf.set(key, node);
  }

  const opens = new Map<string, string[]>(nodes.map(node => [node.id, []]));
  for (const node of nodes) {
    for (const from of new Set(node.needs.flat().map(n => n.node))) opens.get(from)!.push(node.id);
  }

  const chain = new Map<string, number>();
  const measure = (id: string, path: Set<string>): number => {
    const known = chain.get(id);
    if (known) return known;
    if (path.has(id)) return 0;
    const steps = opens.get(id)!.map(next => {
      const together = byId.get(next)!.needs.flat().some(n => n.node === id && n.together);
      return measure(next, new Set(path).add(id)) + (together ? 0 : 1);
    });
    const length = Math.max(1, ...steps);
    chain.set(id, length);
    return length;
  };
  nodes.forEach(node => measure(node.id, new Set()));

  return { nodes, byId, opens, chain };
}

/** Everything a row depends on, using the first way to meet each prerequisite unless one is already met */
export function allNeeds(map: DegreeMap, id: string, done: ReadonlySet<string> = new Set()): Set<string> {
  const found = new Set([id]);
  const visit = (row: string) => {
    for (const need of map.byId.get(row)!.needs) {
      if (need.some(n => done.has(n.node) || found.has(n.node))) continue;
      found.add(need[0].node);
      visit(need[0].node);
    }
  };
  visit(id);
  found.delete(id);
  return found;
}

/** Everything that depends on a row, directly or not */
export function allOpens(map: DegreeMap, id: string): Set<string> {
  const found = new Set([id]);
  for (const row of found) map.opens.get(row)!.forEach(next => found.add(next));
  found.delete(id);
  return found;
}

/** Marks a row as passed together with what it needs, or clears it together with what depended on it */
export function toggle(map: DegreeMap, done: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(done);
  if (!next.delete(id)) {
    allNeeds(map, id, done).forEach(x => next.add(x));
    return next.add(id);
  }
  // clear whatever no longer has its prerequisites, until nothing else falls
  for (let changed = true; changed;) {
    changed = false;
    for (const other of allOpens(map, id)) {
      if (next.has(other) && !meetsNeeds(map.byId.get(other)!, next)) changed = next.delete(other);
    }
  }
  return next;
}

const meetsNeeds = (node: Node, done: ReadonlySet<string>) => node.needs.every(need => need.some(n => done.has(n.node)));

const creditsOf = (map: DegreeMap, ids: Iterable<string>) => [...ids].reduce((sum, id) => sum + (map.byId.get(id)?.credits ?? 0), 0);

/** Credits to finish. On a few of UH's maps the rows alone add up to less, for example where one takes "3 or 4 credits". */
export const creditsNeeded = (map: DegreeMap, degree: Pick<Degree, 'credits'>) =>
  Math.max(degree.credits, map.nodes.reduce((sum, node) => sum + node.credits, 0));

/** Rows that could be taken next semester */
export function openRows(map: DegreeMap, done: ReadonlySet<string>): Set<string> {
  const credits = creditsOf(map, done);
  const open = new Set(map.nodes.filter(node => !done.has(node.id) && Math.max(node.standing, node.level) <= credits).map(node => node.id));
  // a row stays only if every need is passed, or can be taken alongside it
  for (let changed = true; changed;) {
    changed = false;
    for (const id of open) {
      const ready = map.byId.get(id)!.needs.every(need => need.some(n => done.has(n.node) || (n.together && open.has(n.node))));
      if (!ready) changed = open.delete(id);
    }
  }
  return open;
}
