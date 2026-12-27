export type Status = 'passed' | 'taking' | 'failed' | 'dropped';

/** One attempt at a course. The term is "Fall 2024", and missing when the text does not say. */
export type Attempt = { code: string; credits: number; grade?: string; status: Status; transfer: boolean; term?: string };

export type Transcript = {
  attempts: Attempt[];
  /** UH's own numbers, when the transcript prints them */
  gpa?: number;
  /** Lines that may name the student's major, the latest last */
  programs: string[];
};

/** Grade points at UH. S, U, I and W carry none. */
export const POINTS: Record<string, number> = {
  A: 4, 'A-': 3.67, 'B+': 3.33, B: 3, 'B-': 2.67, 'C+': 2.33, C: 2, 'C-': 1.67, 'D+': 1.33, D: 1, 'D-': .67, F: 0
};

const GRADE = String.raw`(?:[ABCD][+-]?|F|S|U|I|IP|P|Q|W[PFQ]?|CR|NCR?|T[A-DFR]?)`;
const AFTER = new RegExp(String.raw`\d\.\d+\s+(${GRADE})(?=\s|$)`, 'g');
const BEFORE = new RegExp(String.raw`(?:^|\s)((?!I\s)${GRADE})\s+\d+\.\d`);
const LAST = new RegExp(String.raw`\s([ABCD][+-]?|F|W)\s*$`);
const COURSE = /\b(?!FALL\b|TERM\b|YEAR\b|PAGE\b|ROOM\b)([A-Z]{3,4})[ \t-]*(\d{4})H?\b/g;

const TERM = /^\s*(?:(fall|spring|summer)\b\D{0,24}(20\d\d)|(20\d\d)\s+(fall|spring|summer))\b/i;
const START = /beginning of \w* ?record|institution credit/i;

/** What a grade means. Without one, a class with printed credits is in progress. */
export const statusOf = (grade: string | undefined, printed: boolean): Status => {
  if (!grade) return printed ? 'taking' : 'passed';
  if (grade === 'I' || grade === 'IP') return 'taking';
  if (/^[WQ]/.test(grade)) return 'dropped';
  return grade === 'F' || grade === 'U' || /^NC/.test(grade) ? 'failed' : 'passed';
};

/**
 * Reads courses, credits and grades from the text of a transcript. A plain list of courses works too:
 * without grades, every course on it counts as passed.
 */
export function readTranscript(text: string, known: { has(code: string): boolean }): Transcript {
  const attempts: Attempt[] = [];
  const programs: string[] = [];
  // transfer credit can sit under a semester too, so it only ends where UH's own record starts
  let ownRecord = !START.test(text);
  let transfer = false;
  let term: string | undefined;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const heading = line.match(TERM);
    if (heading) {
      const season = (heading[1] ?? heading[4]).toLowerCase();
      term = `${season[0].toUpperCase()}${season.slice(1)} ${heading[2] ?? heading[3]}`;
      if (ownRecord) transfer = false;
    } else if (START.test(line)) {
      ownRecord = true;
      transfer = false;
    } else if (/transfer|test credit|credit by exam|advanced placement/i.test(line)) transfer = true;
    if (/\b(major|plan|program|degree)\b/i.test(line)) programs.push(line.trim());
    const found = [...line.toUpperCase().matchAll(COURSE)];
    found.forEach((match, i) => {
      const code = `${match[1]} ${match[2]}`;
      if (!known.has(code)) return;
      // two columns can end up on one line, so a course ends where the next one starts
      const rest = line.slice(match.index + match[0].length, found[i + 1]?.index);
      const numbers = rest.match(/\d+\.\d+/g) ?? [];
      const grade = [...rest.matchAll(AFTER)].at(-1)?.[1] ?? rest.match(BEFORE)?.[1] ?? (numbers.length === 0 ? rest.match(LAST)?.[1] : undefined);
      attempts.push({
        code, grade, status: statusOf(grade, numbers.length > 0),
        credits: Number(numbers[0]) || Number(match[2][1]) || 0,
        transfer: transfer || Boolean(grade?.startsWith('T')),
        ...(term && { term })
      });
    });
  }
  const printed = [...text.matchAll(/cum(?:ulative)?\.?\s*GPA:?\s*(\d\.\d{2,3})/gi)].at(-1);
  return { attempts, gpa: printed ? Number(printed[1]) : undefined, programs };
}

/** What to do with each course once repeats are settled: one pass is enough */
export function settle(attempts: Attempt[]): Record<Status, string[]> {
  const best = new Map<string, Status>();
  const order: Status[] = ['dropped', 'failed', 'taking', 'passed'];
  for (const { code, status } of attempts) {
    if (order.indexOf(status) >= order.indexOf(best.get(code) ?? 'dropped')) best.set(code, status);
  }
  const of = (status: Status) => [...best].filter(([, s]) => s === status).map(([code]) => code);
  return { passed: of('passed'), taking: of('taking'), failed: of('failed'), dropped: of('dropped') };
}

/** Passed with a grade that many majors do not accept */
export const lowGrades = (attempts: Attempt[]) => attempts.filter(a => a.status === 'passed' && a.grade?.startsWith('D')).map(a => a.code);
