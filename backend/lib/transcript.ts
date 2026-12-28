export type Status = 'passed' | 'taking' | 'failed' | 'dropped';

/** One attempt at a course. The term is "Fall 2024", and missing when the text does not say. */
export type Attempt = {
  code: string; credits: number; grade?: string; status: Status; transfer: boolean; term?: string;
  /** Who taught it, when the transcript says so */
  instructors?: string[];
  /** Core areas the transcript counts it for */
  core?: string[];
  /** Taken again, so UH gives credit for another attempt */
  repeated?: true;
  /** Only for courses the catalog data does not have, such as "HIST ELEC" */
  title?: string;
};

export type Transcript = {
  attempts: Attempt[];
  /** UH's own numbers, when the transcript prints them */
  gpa?: number;
  /** Credits behind that GPA */
  hours?: number;
  /** Lines that may name the student's major, the latest last */
  programs: string[];
  /** The minors on the latest semester, as printed: "Mathematics" */
  minors: string[];
  /** The majors on the latest semester, as printed: "Plan: Computer Science, BS Major" */
  plans: string[];
  /** The transcript marks the Texas core as completed */
  coreDone?: true;
  /** Drops UH counts toward the limit of six */
  drops?: number;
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
// UH's own transcript prints "FA 2022" alone on a line
const SHORT_TERM = /^\s*(FA|SP|SU|SS)\s+(20\d\d)\s*$/;
const SEASON: Record<string, string> = { FA: 'Fall', SP: 'Spring', SU: 'Summer', SS: 'Summer' };
// a course row, also for courses that are not in the catalog data: "CORE 1101 College Success 1.000", "HIST ELEC History Elec 3.000"
const ROW = /^\s*(?!TERM\b)([A-Z]{3,4})\s+(\d[0-9A-Z]{3}|ELEC)\s+(\S.*?)\s+\d+\.\d{2,3}\b/;
const NAME = /^\p{Lu}[\p{L}'’.-]*(?: [\p{L}'’.-]+){1,5}$/u;
const NOT_A_NAME = /^(attempted|course|description|unofficial|page|term|cum|name|student id|program|plan|good academic|academic|dean's|president's|undergraduate|graduate|repeated|end of|beginning)\b/i;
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
  let naming = false; // more instructors can follow, one on each line
  let minors: string[] = [];
  let plans: string[] = [];
  let listed = 0; // how many rows were read when the plans were
  let since = 0; // the first row after the last "Transferred to Term"
  let moved = false;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const last = attempts.at(-1);
    const instructor = line.match(/^\s*instructors?:\s*(.*)$/i);
    const name = (instructor ? instructor[1] : line).trim();
    naming = Boolean(instructor) || naming && NAME.test(name) && !NOT_A_NAME.test(name);
    if (naming) {
      if (last && name && !/^(staff|tba|to be announced)$/i.test(name)) last.instructors = [...new Set([...last.instructors ?? [], name])];
      continue;
    }
    // the other school's row comes first, then "Transferred to Term FA 2023 as", then UH's row. Only UH's counts.
    if (/^\s*transferred to term\b/i.test(line)) {
      const incoming = attempts.length - since - (moved ? 1 : 0);
      if (incoming > 0) attempts.length -= moved ? 1 : incoming;
      since = attempts.length;
      moved = transfer = true;
      continue;
    }
    const areas = [...line.matchAll(/\((\d\d)\)\s*Core\b/gi)].map(area => area[1]);
    if (areas.length > 0) {
      if (last) last.core = [...new Set([...last.core ?? [], ...areas])];
      continue;
    }
    if (/^\s*repeated:.*excluded/i.test(line)) {
      if (last) last.repeated = true;
      continue;
    }

    const heading = line.match(TERM);
    const short = line.match(SHORT_TERM);
    const row = line.match(ROW);
    const isCourse = row || /^\s*[A-Z]{3,4}\s+\d{4}\b/.test(line); // "MECE 4364 Heat Transfer" is not transfer credit
    if (heading || short) {
      const season = short ? SEASON[short[1]] : (heading![1] ?? heading![4]).toLowerCase();
      term = `${season[0].toUpperCase()}${season.slice(1)} ${short ? short[2] : heading![2] ?? heading![3]}`;
      if (ownRecord) transfer = false;
    } else if (START.test(line)) {
      ownRecord = true;
      transfer = false;
    } else if (!isCourse && /transfer|test credit|credit by exam|advanced placement/i.test(line)) transfer = true;
    if (/^\s*program:/i.test(line) && attempts.length !== listed) { minors = []; plans = []; listed = attempts.length; } // each semester lists its plans again
    if (!isCourse && /\b(major|plan|program|degree)\b/i.test(line)) {
      if (/\bminor\b/i.test(line)) {
        const minor = line.replace(/^\s*plan:|\bminor( in)?\b|,/gi, ' ').replace(/\s+/g, ' ').trim();
        if (minor && !minors.includes(minor)) minors.push(minor);
      } else {
        programs.push(line.trim());
        if (/^\s*plan:/i.test(line) && !plans.includes(line.trim())) plans.push(line.trim());
      }
    }
    const isNew = row && !known.has(`${row[1]} ${row[2]}`);
    // a title can look like a course too: "HIST 2312 Western Civilization from 1450"
    const found = [...line.toUpperCase().matchAll(COURSE)].filter((match, i, all) => i === 0 || !row
      || known.has(`${match[1]} ${match[2]}`) && match[0] !== all[i - 1][0]);
    if (isNew && found.length < 2) {
      const rest = line.slice(line.indexOf(row[3]) + row[3].length);
      const grade = [...rest.matchAll(AFTER)].at(-1)?.[1];
      attempts.push({
        code: `${row[1]} ${row[2]}`, title: row[3], grade, status: statusOf(grade, true), credits: Number(rest.match(/\d+\.\d+/)![0]),
        transfer: transfer || Boolean(grade?.startsWith('T')), ...(term && { term })
      });
      continue;
    }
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
  const printed = [...text.matchAll(/cum(?:ulative)?\.?\s*GPA:?\s*(\d\.\d{2,3})(?:[ \t]+Cum Totals[ \t]+[\d.]+[ \t]+[\d.]+[ \t]+(\d+\.\d+))?/gi)].at(-1);
  const drops = text.match(/51\.907[^\n]*?drops?\s+(\d)\b/i);
  return {
    attempts, programs, minors, plans,
    gpa: printed ? Number(printed[1]) : undefined,
    hours: printed?.[2] ? Number(printed[2]) : undefined,
    ...(/state mandated core\s+status:?\s+completed/i.test(text) && { coreDone: true as const }),
    ...(drops && { drops: Number(drops[1]) })
  };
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

/** Passed with a grade that many majors do not accept, and not repeated with a better one */
export function lowGrades(attempts: Attempt[]): string[] {
  const passed = attempts.filter(a => a.status === 'passed');
  const better = new Set(passed.filter(a => !a.grade?.startsWith('D')).map(a => a.code));
  return [...new Set(passed.map(a => a.code))].filter(code => !better.has(code));
}
