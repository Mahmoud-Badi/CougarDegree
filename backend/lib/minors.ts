import { isCapstone } from './capstone';
import type { DegreeMap, Node } from './degreeMap';
import { isAdvanced, isElective } from './passed';
import type { Courses, Degree } from './types';

/** Part of a minor: this many credits from these courses */
export type Rule = {
  credits: number;
  title: string;
  /** "COSC 1336", "COSC 3000+" for any from 3000 up, "-COSC 3500" to leave one out. Empty when the department approves them. */
  from: string[];
};

/** A minor, or a track inside one major. Without rules, only UH's own page has the courses. */
export type Minor = {
  id: string;
  name: string;
  url: string;
  major?: string;
  hours?: number;
  advanced?: number;
  gpa?: number;
  /** Year of the source, or empty when the page has none */
  year?: string;
  note?: string;
  rules?: Rule[];
  /** Majors that cannot take it, or the only college that can */
  closed?: string[];
  college?: string;
  /** Hours that may also count for the major */
  share?: number;
  /** The student added the course list themselves */
  own?: true;
};

/** The course list of a minor that is only in UH's catalog, as the student copied it */
export type OwnList = { hours: number; codes: string[] };

export type Use = { code: string; credits: number; passed: boolean };
export type RuleState = { rule: Rule; uses: Use[]; left: number };

const hoursOf = (code: string, courses: Courses) => courses[code]?.credits || Number(code.split(' ')[1][1]) || 3;

export function counts(rule: Rule, code: string): boolean {
  if (rule.from.includes(`-${code}`)) return false;
  const [subject, number] = code.split(' ');
  return rule.from.some(entry => {
    const [s, n] = entry.split(' ');
    return s === subject && (n.endsWith('+') ? number >= n.slice(0, 4) : n === number);
  });
}

/** Narrow rules pick first, so a course that fits only one of them is not spent on a wide one */
const width = (rule: Rule) => rule.from.length === 0 ? 1000 : rule.from.length + (rule.from.some(entry => entry.endsWith('+')) ? 100 : 0);

/** Which courses fill which part. Passed courses are used before planned ones, and each course once. */
export function fillRules(minor: Minor, passed: string[], planned: string[], courses: Courses): RuleState[] {
  const states = minor.rules!.map((rule): RuleState => ({ rule, uses: [], left: rule.credits }));
  const free = [...new Set(passed)].map(code => ({ code, passed: true }));
  free.push(...[...new Set(planned)].filter(code => !passed.includes(code)).map(code => ({ code, passed: false })));
  for (const state of [...states].sort((a, b) => width(a.rule) - width(b.rule))) {
    for (const course of [...free]) {
      if (state.left <= 0) break;
      if (!counts(state.rule, course.code)) continue;
      const credits = hoursOf(course.code, courses);
      state.uses.push({ ...course, credits });
      state.left = Math.max(0, state.left - credits);
      free.splice(free.indexOf(course), 1);
    }
  }
  return states;
}

const total = (states: RuleState[]) => states.reduce((sum, { rule, left }) => sum + rule.credits - left, 0);
export const leftOf = (states: RuleState[]) => states.reduce((sum, { left }) => sum + left, 0);
export const passedOf = (states: RuleState[]) => states.reduce((sum, { rule, uses }) =>
  sum + Math.min(rule.credits, uses.reduce((s, use) => s + (use.passed ? use.credits : 0), 0)), 0);

const plain = (name: string) => name.toLowerCase().replace('&', 'and').replace('’', "'").replace(' studies', '');

/** The minor a transcript names */
export const minorNamed = (minors: Minor[], name: string) => minors.find(minor => !minor.major && plain(minor.name) === plain(name));

/** The minors with the lists a student added to those without one */
export const withOwn = (minors: Minor[], own: Record<string, OwnList>): Minor[] => minors.map(minor => {
  const list = own[minor.id];
  return minor.rules || !list ? minor : { ...minor, own: true, hours: list.hours, rules: [{ credits: list.hours, title: 'From your list', from: list.codes }] };
});

const LISTED = /\b([A-Z]{2,4})[ \t-]*(\d{4})\b|(?:,|\/|&|\bor\b|\band\b)\s*(\d{4})\b/g;

/** Finds the courses and the hours in the text of UH's page. "ACCT 3366, 3367" is two courses. */
export function readList(text: string, known: { has(code: string): boolean }): { hours?: number; codes: string[] } {
  const codes = new Set<string>();
  let subject = '';
  for (const [, word, number, bare] of text.matchAll(LISTED)) {
    if (word) subject = word;
    const code = `${subject} ${number ?? bare}`;
    if (known.has(code)) codes.add(code);
  }
  // the whole minor comes before its parts, and no UH minor is under 12 hours
  const hours = [...text.matchAll(/\b(\d{2})\s*(?:total\s+|semester\s+|credit\s+)*(?:hours|credits)\b/gi)].map(([, n]) => Number(n)).find(n => n >= 12 && n <= 36);
  return { hours, codes: [...codes] };
}

/** The minors that still miss credits, with only the parts that do */
export const unfinished = (minors: Minor[], passed: string[], planned: string[], courses: Courses): Minor[] => minors.flatMap(minor => {
  if (!minor.rules) return [];
  const rules = fillRules(minor, passed, planned, courses).filter(({ left }) => left > 0).map(({ rule }) => rule);
  return rules.length > 0 ? [{ ...minor, rules }] : [];
});

export type Closest = { minor: Minor; covered: number };

/** Minors the student could take, with the ones their courses already cover the most first */
export function closestMinors(minors: Minor[], degree: Pick<Degree, 'major' | 'college'>, passed: string[], planned: string[], courses: Courses): Closest[] {
  return minors.flatMap(minor => {
    // a minor in the major itself, such as Human Nutrition for Human Nutrition and Foods
    const own = plain(degree.major).startsWith(plain(minor.name)) || minor.closed?.includes(degree.major) || (minor.college && minor.college !== degree.college);
    if (!minor.rules || minor.major || own) return [];
    const covered = Math.min(total(fillRules(minor, passed, planned, courses)), minor.share ?? Infinity);
    return covered > 0 ? [{ minor, covered }] : [];
  }).sort((a, b) => (a.minor.hours! - a.covered) - (b.minor.hours! - b.covered) || a.minor.name.localeCompare(b.minor.name));
}

/** Rows UH's own map keeps for a minor */
export const forMinor = (node: Node) => !node.item.options && /\bminor\b/i.test(node.title);

/** Open rows of the degree a minor can go in: rows for a minor first, then the capstone, then electives */
export function roomFor(map: DegreeMap, done: ReadonlySet<string>, used: Record<string, string>): Node[] {
  return map.nodes.filter(node => !node.item.options && !node.item.core && !done.has(node.id) && !used[node.id] && (forMinor(node) || isCapstone(node) || isElective(node)))
    .sort((a, b) => rank(a) - rank(b));
}
const rank = (node: Node) => forMinor(node) ? 0 : isCapstone(node) ? 1 : 2;

export type Placed = { used: Record<string, string>; choices: Record<string, number>; extra: string[] };

/**
 * Finds a row for each course, where it costs the fewest extra credits: a row that offers it,
 * then a core area that accepts it, then a row for a minor or an elective. The rest is returned as extra.
 */
export function placeCourses(codes: string[], map: DegreeMap, done: ReadonlySet<string>, used: Record<string, string>, courses: Courses): Placed {
  const room = roomFor(map, done, used);
  const placed: Placed = { used: {}, choices: {}, extra: [] };
  const isFree = (node: Node) => !done.has(node.id) && !used[node.id] && !(node.id in placed.used) && !(node.id in placed.choices);
  for (const code of codes) {
    const advanced = code.split(' ')[1] >= '3000';
    const credits = hoursOf(code, courses);
    const offered = map.nodes.find(node => isFree(node) && node.item.options?.some(option => option.length === 1 && option[0] === code));
    if (offered) {
      placed.choices[offered.id] = offered.item.options!.findIndex(option => option.length === 1 && option[0] === code);
      continue;
    }
    const core = map.nodes.find(node => isFree(node) && node.item.core && courses[code]?.core?.includes(node.item.core) && node.credits <= credits);
    const fits = room.filter(node => isFree(node) && node.credits <= credits && (advanced || !isAdvanced(node)));
    // an advanced course goes in an advanced row, so the open ones stay free for the others
    const row = core ?? fits.find(node => advanced && isAdvanced(node)) ?? fits[0];
    if (row) placed.used[row.id] = code;
    else placed.extra.push(code);
  }
  return placed;
}

/** Courses that can fill a part, without the ones already taken */
export function choicesFor(rule: Rule, courses: Courses, taken: ReadonlySet<string>): string[] {
  const listed = rule.from.filter(entry => /^\w+ \d{4}$/.test(entry));
  const open = rule.from.some(entry => entry.endsWith('+')) ? Object.keys(courses).filter(code => counts(rule, code)) : [];
  return [...new Set([...listed, ...open])].filter(code => !taken.has(code));
}

const words = (text: string) => text.toLowerCase().replace(/[.’']/g, '').split(/[^a-z0-9]+/).filter(Boolean);

export function findMinors(minors: Minor[], text: string): Minor[] {
  const typed = words(text);
  return minors.filter(minor => typed.every(word => words(minor.name).some(other => other.startsWith(word))))
    .sort((a, b) => Number(Boolean(b.rules)) - Number(Boolean(a.rules)));
}
