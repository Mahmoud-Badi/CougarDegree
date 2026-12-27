import type { DegreeMap, Node } from './degreeMap';
import type { Courses } from './types';

export type Match = {
  /** Which passed course fills which row */
  rows: Record<string, string[]>;
  /** The option to pick on rows that offer several */
  choices: Record<string, number>;
  /** Half of a pair, such as a lecture without its lab */
  half: { code: string; missing: string[] }[];
  /** No row left for these */
  extra: string[];
};

/** "GEOL 1103" is the lab of "GEOL 1303" */
export const labOf = (code: string) => code.replace(/^(\w+ \d)\d/, '$11');
/** "Approved Natural Science Lecture and Lab" takes two courses in one row */
const takesLab = (node: Node) => !node.item.options && /natural science/i.test(node.title) && /\blab/i.test(node.title);

/** The courses in a row. An open row with a lecture and a lab goes by the name of the lecture. */
export const codesIn = (node: Node, used: Record<string, string>): string[] =>
  !used[node.id] ? node.codes : takesLab(node) ? [used[node.id], labOf(used[node.id])] : [used[node.id]];

/** "COSC Advanced Elective" takes COSC courses from 3000 up */
function fitsSlot(node: Node, code: string, courses: Courses): boolean {
  if (node.item.options || node.item.core) return false;
  // "Approved Natural Science Lecture" takes the science courses of the core
  if (/natural science/i.test(node.title)) return Boolean(courses[code]?.core?.includes('30')) && node.credits <= courses[code].credits;
  const [subject, number] = code.split(' ');
  if (!new RegExp(`\\b${subject}\\b`).test(node.title)) return false;
  return Number(number) >= (/advanced|3000|upper/i.test(node.title) ? 3000 : /4000/.test(node.title) ? 4000 : 1000);
}

/** Rows any course can fill, except that advanced ones want 3000 level or up */
export const isElective = (node: Node) => !node.item.options
  && /\bfree elective|^((approved )?general )?elective( course)?\b|^advanced (course|elective)|^course, 3000/i.test(node.title) && !/ARTH|capstone$/i.test(node.title);
export const isAdvanced = (node: Node) => /advanced|3000/i.test(node.title);

/**
 * Finds the row each passed course fills: a row that names it first, then a core area,
 * then an elective of its subject, then any open elective.
 */
export function matchCourses(map: DegreeMap, courses: Courses, passed: string[], taken: ReadonlySet<string> = new Set()): Match {
  const match: Match = { rows: {}, choices: {}, half: [], extra: [] };
  const free = map.nodes.filter(node => !taken.has(node.id));
  let left = [...passed];
  const fill = (node: Node, codes: string[]) => {
    match.rows[node.id] = codes;
    free.splice(free.indexOf(node), 1);
    left = left.filter(code => !codes.includes(code));
  };

  // the option the map already uses first, so "3367 or 3366" and "3368 or 3367" do not steal from each other
  for (const node of [...free]) {
    if (node.codes.length > 0 && node.codes.every(code => left.includes(code))) {
      if (node.item.options!.length > 1) match.choices[node.id] = node.item.options!.indexOf(node.codes);
      fill(node, node.codes);
    }
  }
  for (const node of [...free]) {
    const option = node.item.options?.findIndex(codes => codes.every(code => left.includes(code))) ?? -1;
    if (option < 0) continue;
    match.choices[node.id] = option;
    fill(node, node.item.options![option]);
  }
  for (const node of free.filter(takesLab)) {
    const lecture = left.find(code => labOf(code) !== code && left.includes(labOf(code)) && courses[code]?.core?.includes('30')
      && courses[code].credits + (courses[labOf(code)]?.credits ?? 0) >= node.credits);
    if (lecture) fill(node, [lecture, labOf(lecture)]);
  }
  for (const code of [...left]) {
    const pair = free.flatMap(node => node.item.options ?? []).find(codes => codes.includes(code));
    if (pair) {
      match.half.push({ code, missing: pair.filter(other => other !== code) });
      left = left.filter(other => other !== code);
      continue;
    }
    const slot = free.find(node => node.item.core && courses[code]?.core?.includes(node.item.core))
      ?? free.find(node => fitsSlot(node, code, courses));
    if (slot) fill(slot, [code]);
  }
  for (const code of [...left]) {
    const elective = free
      .filter(node => isElective(node) && node.credits <= (courses[code]?.credits ?? 0) && (!isAdvanced(node) || code.split(' ')[1] >= '3000'))
      .sort((a, b) => Number(isAdvanced(b)) - Number(isAdvanced(a)))[0];
    if (elective) fill(elective, [code]);
  }
  match.extra = left;
  return match;
}

export type Marked = Pick<Match, 'half' | 'extra'> & {
  /** Rows passed because of these courses */
  rows: string[];
  /** The course in each open row, new ones only */
  used: Record<string, string>;
  choices: Record<string, number>;
};

/**
 * Marks courses as passed on a map that may be partly filled already. A course that is on a passed
 * row is not counted again, and one that fits a passed row without a name gives that row its name.
 */
export function markPassed(map: DegreeMap, courses: Courses, passed: string[], done: ReadonlySet<string>, used: Record<string, string>): Marked {
  const isOpen = (id: string) => !map.byId.get(id)!.item.options;
  const counted = new Set(map.nodes.filter(node => done.has(node.id)).flatMap(node => codesIn(node, used)));
  // a course the student had planned for an open row passes that row
  const planned = map.nodes.filter(node => !done.has(node.id) && used[node.id] && passed.includes(used[node.id]));
  planned.forEach(node => counted.add(used[node.id]));
  const left = passed.filter(code => code in courses && !counted.has(code));

  const held = new Set([...done, ...planned.map(node => node.id)]);
  const nameless = new Set([...done].filter(id => isOpen(id) && !used[id]));
  const named = matchCourses(map, courses, left, new Set(map.nodes.map(node => node.id).filter(id => !nameless.has(id))));
  // rows that hold a planned course are only given away when nothing else is left
  const first = matchCourses(map, courses, named.extra, new Set([...held, ...Object.keys(used)]));
  const second = matchCourses(map, courses, first.extra, new Set([...held, ...Object.keys(first.rows)]));

  const rows = { ...first.rows, ...second.rows };
  const slots = Object.entries({ ...named.rows, ...rows }).filter(([id]) => isOpen(id));
  return {
    rows: [...planned.map(node => node.id), ...Object.keys(rows)],
    used: Object.fromEntries(slots.map(([id, codes]) => [id, codes[0]])),
    choices: { ...first.choices, ...second.choices },
    half: [...first.half, ...second.half],
    extra: second.extra
  };
}
