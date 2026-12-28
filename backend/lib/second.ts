import { isCapstone } from './capstone';
import type { DegreeMap, Node } from './degreeMap';
import { buildDegreeMap } from './degreeMap';
import { forMinor } from './minors';
import { isElective, matchCourses } from './passed';
import { slotFor } from './slots';
import type { Courses, Degree } from './types';

export type SecondState = {
  /** Credits of the second major itself: without the core, free electives and capstone, which the first degree covers */
  total: number;
  /** Credits still missing from the plan */
  left: number;
  covered: { node: Node; codes: string[] }[];
  /** Rows with one set choice */
  required: Node[];
  /** Rows that offer several courses */
  choose: Node[];
  /** Rows that only say what kind of course fits, grouped by name */
  open: { title: string; rows: Node[]; codes: string[] | null }[];
};

const isOwn = (node: Node) => !node.item.core && !isElective(node) && !isCapstone(node) && !forMinor(node);
const creditsOf = (nodes: Node[]) => nodes.reduce((sum, node) => sum + node.credits, 0);

/** Both majors ask for the same open row, whatever the student puts in it */
const kindOf = (title: string) => /natural science/i.test(title) ? `science${/\blab/i.test(title) ? ' and lab' : ''}` : title;

// the lists behind open rows take long to make, and many degrees share them
const known = new WeakMap<Courses, Map<string, string[] | null>>();
function listFor(node: Node, major: string, courses: Courses): string[] | null {
  const lists = known.get(courses) ?? known.set(courses, new Map()).get(courses)!;
  const key = `${node.title}|${node.credits}|${major}`;
  if (!lists.has(key)) {
    const slot = slotFor(node, courses, [], major);
    lists.set(key, slot && !slot.wide ? slot.codes : null);
  }
  return lists.get(key)!;
}

/** Names of the open rows that have no course yet */
export const waitingIn = (map: DegreeMap, used: Record<string, string>) => map.nodes.filter(node => isOwn(node) && !node.item.options && !used[node.id]).map(node => node.title);

/** What a second major needs on top of the courses a student has passed or planned. `waiting` are the open rows of the first major. */
export function secondState(degree: Degree, codes: string[], courses: Courses, waiting: string[] = [], map: DegreeMap = buildDegreeMap(degree, courses)): SecondState {
  const own = map.nodes.filter(isOwn);
  const others = new Set(map.nodes.filter(node => !isOwn(node)).map(node => node.id));
  const { rows } = matchCourses(map, courses, [...new Set(codes)], others);
  const spent = new Set(Object.values(rows).flat());
  // rows whose name spells the subject out, such as "Geology Elective"
  const shared = waiting.map(kindOf);
  for (const node of own) {
    if (node.item.options || rows[node.id]) continue;
    const list = listFor(node, degree.major, courses);
    const code = codes.find(one => !spent.has(one) && list?.includes(one));
    if (code) { rows[node.id] = [code]; spent.add(code); continue; }
    const same = shared.indexOf(kindOf(node.title));
    if (same >= 0) { rows[node.id] = []; shared.splice(same, 1); }
  }
  const left = own.filter(node => !rows[node.id]);
  const open = Map.groupBy(left.filter(node => !node.item.options), node => node.title);
  return {
    total: creditsOf(own),
    left: creditsOf(left),
    covered: own.filter(node => rows[node.id]).map(node => ({ node, codes: rows[node.id] })),
    required: left.filter(node => node.item.options?.length === 1),
    choose: left.filter(node => (node.item.options?.length ?? 0) > 1),
    open: [...open].map(([title, group]) => ({ title, rows: group, codes: listFor(group[0], degree.major, courses) }))
  };
}

/** Degrees a student can add: not their own major again, none that want an earlier degree or license, and not the one that is made of minors */
export const canAdd = (degrees: Degree[], current: Pick<Degree, 'major'>) => degrees.filter(degree => !degree.entry && degree.major !== current.major && degree.major !== 'Liberal Studies');

/** The majors that need the fewest courses the student does not have yet */
export function closestSeconds(degrees: Degree[], codes: string[], courses: Courses, waiting: string[] = []): { degree: Degree; left: number; total: number }[] {
  return degrees.map(degree => {
    const { left, total } = secondState(degree, codes, courses, waiting);
    return { degree, left, total };
  }).sort((a, b) => a.left - b.left || a.degree.id.localeCompare(b.degree.id));
}
