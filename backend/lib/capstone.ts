import type { DegreeMap, Node } from './degreeMap';
import { codesIn } from './passed';
import type { PlanState } from './planState';
import type { Courses, Degree } from './types';

/** UH's own page on the capstone every science and math major needs */
export const CAPSTONE_PAGE = 'https://www.uh.edu/nsm/students/undergraduate/advising/nsm-capstone/';

/** Rows the science and math maps keep for a capstone, such as "Capstone or Free Elective" */
export const isCapstone = (node: Node) => !node.item.options && /^(NSM )?capstone\b/i.test(node.title);

/** A capstone made of set courses. A minor, a second major or a second degree counts too. */
export type Route = { id: string; name: string; codes: string[]; note?: string };

const SEQUENCES: Route[] = [
  { id: 'data', name: 'Data science sequence', codes: ['COSC 3337', 'COSC 4337'] },
  { id: 'software', name: 'Software sequence', codes: ['COSC 4353', 'COSC 4354'] },
  { id: 'ubiquitous', name: 'Software sequence, with ubiquitous computing', codes: ['COSC 4353', 'COSC 4355'] },
  { id: 'games', name: 'Game development sequence', codes: ['COSC 4358', 'COSC 4359'] }
];
const FIELD: Record<string, Route> = {
  Geology: { id: 'field', name: 'Summer field camp', codes: ['GEOL 3355', 'GEOL 3360'] },
  Geophysics: { id: 'field', name: 'Field camp and signal analysis', codes: ['GEOL 4355', 'GEOL 4381'] }
};
const SUBJECTS: Record<string, string> = {
  'Computer Science': 'COSC', Mathematics: 'MATH', Biology: 'BIOL', 'Biochemical & Biophysical Sciences': 'BCHS', Chemistry: 'CHEM',
  Physics: 'PHYS', Geology: 'GEOL', Geophysics: 'GEOL', 'Earth Science': 'GEOL', 'Environmental Sciences': 'GEOL'
};

/** The capstones a major can do with courses of its own department */
export function routesFor(degree: Pick<Degree, 'major'>, courses: Courses): Route[] {
  const subject = SUBJECTS[degree.major];
  const own: Route[] = subject ? [
    { id: 'research', name: 'Senior research project', codes: [`${subject} 3396`, `${subject} 4396`], note: 'You find a professor to do it with first.' },
    { id: 'thesis', name: 'Senior honors thesis', codes: [`${subject} 3399`, `${subject} 4399`], note: 'Set up with the Honors College and a professor.' }
  ] : [];
  return [...(subject === 'COSC' ? SEQUENCES : []), ...(FIELD[degree.major] ? [FIELD[degree.major]] : []), ...own].filter(route => route.codes.every(code => code in courses));
}

type Plan = Pick<PlanState, 'done' | 'used' | 'choices' | 'added' | 'moves'>;
/** Rows a capstone course may sit in. UH does not count it for another requirement of the major. */
const isRoom = (node: Node) => isCapstone(node) || Boolean(node.item.added);
const holding = (map: DegreeMap, used: Plan['used'], code: string) => map.nodes.filter(node => codesIn(node, used).includes(code));

/** Field camp is a named row on the geology maps, so there it counts where it is */
const counts = (route: Route, node: Node) => isRoom(node) || route.id === 'field';

/** How far a capstone of set courses is */
export function routeState(route: Route, map: DegreeMap, { done, used }: Pick<Plan, 'done' | 'used'>): 'passed' | 'planned' | null {
  const rows = route.codes.map(code => holding(map, used, code).find(node => counts(route, node)));
  if (rows.some(row => !row)) return null;
  return rows.every(row => done.includes(row!.id)) ? 'passed' : 'planned';
}

/** A course that is already spent on a passed row UH names, so it cannot be the capstone as well */
export function spentOn(route: Route, map: DegreeMap, { done, used }: Pick<Plan, 'done' | 'used'>): string | undefined {
  return route.codes.find(code => holding(map, used, code).some(node => node.item.options && !counts(route, node)
    && (done.includes(node.id) || node.item.options.length === 1)));
}

/**
 * Puts the courses of a capstone in the capstone rows, and the rest on top of the degree. A course that sits
 * in an elective moves out of it, and a row that offers it next to others takes one of the others.
 */
export function planRoute(route: Route, map: DegreeMap, plan: Plan): Plan {
  const used = { ...plan.used };
  const choices = { ...plan.choices };
  const added = [...plan.added];
  const done = new Set(plan.done);
  for (const code of route.codes) {
    const rows = holding(map, used, code);
    if (rows.some(node => counts(route, node)) || added.includes(code)) continue;
    let passed = false;
    for (const node of rows) {
      if (node.item.options) choices[node.id] = node.item.options.findIndex(option => !option.some(one => route.codes.includes(one)));
      else { delete used[node.id]; passed = done.delete(node.id) || passed; }
    }
    const room = map.nodes.find(node => isCapstone(node) && !used[node.id] && !done.has(node.id) && node.credits >= 3);
    if (room) used[room.id] = code;
    else added.push(code);
    if (passed) done.add(room?.id ?? `+${code}`);
  }
  return { ...plan, used, choices, added, done: [...done] };
}

/** Takes a planned capstone out again. Passed courses stay. */
export function dropRoute(route: Route, map: DegreeMap, plan: Plan): Plan {
  const kept = (id: string) => plan.done.includes(id);
  return {
    ...plan,
    used: Object.fromEntries(Object.entries(plan.used).filter(([id, code]) => kept(id) || !route.codes.includes(code) || !isCapstone(map.byId.get(id)!))),
    added: plan.added.filter(code => kept(`+${code}`) || !route.codes.includes(code)),
    moves: Object.fromEntries(Object.entries(plan.moves).filter(([id]) => !route.codes.some(code => id === `+${code}`) || kept(id)))
  };
}
