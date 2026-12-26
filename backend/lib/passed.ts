import type { DegreeMap, Node } from './degreeMap';
import type { Courses } from './types';

/** Every course code in a text, for example a pasted transcript */
export const codesIn = (text: string, known: { has(code: string): boolean }): string[] =>
  [...new Set([...text.toUpperCase().matchAll(/\b(?!FALL\b)([A-Z]{3,4})[\s-]*(\d{4})\b/g)].map(m => `${m[1]} ${m[2]}`))]
    .filter(code => known.has(code));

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

/** "COSC Advanced Elective" takes COSC courses from 3000 up */
function fitsSlot(node: Node, code: string): boolean {
  if (node.item.options || node.item.core) return false;
  const [subject, number] = code.split(' ');
  if (!new RegExp(`\\b${subject}\\b`).test(node.title)) return false;
  return Number(number) >= (/advanced|3000|upper/i.test(node.title) ? 3000 : /4000/.test(node.title) ? 4000 : 1000);
}

/** Rows any course can fill, except that advanced ones want 3000 level or up */
const isElective = (node: Node) => !node.item.options
  && /\bfree elective|^((approved )?general )?elective( course)?\b|^advanced (course|elective)/i.test(node.title) && !/ARTH|capstone$/i.test(node.title);
const isAdvanced = (node: Node) => /advanced|3000/i.test(node.title);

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
  for (const code of [...left]) {
    const pair = free.flatMap(node => node.item.options ?? []).find(codes => codes.includes(code));
    if (pair) {
      match.half.push({ code, missing: pair.filter(other => other !== code) });
      left = left.filter(other => other !== code);
      continue;
    }
    const slot = free.find(node => node.item.core && courses[code]?.core?.includes(node.item.core))
      ?? free.find(node => fitsSlot(node, code));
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
