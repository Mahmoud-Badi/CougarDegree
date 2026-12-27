import { gpaOf, type Gpa } from './gpa';
import type { GradesByCourse, Professor, Taught } from './grades';
import type { Major } from './majors';
import { POINTS, type Attempt } from './transcript';

/** What the transcript page says about one student. Everything here runs on their device. */

export type Semester = {
  /** Missing for transfer and test credit, and for a plain list of courses */
  term?: string;
  attempts: Attempt[];
  /** This semester alone, and all semesters up to it */
  own: Gpa;
  overall: Gpa;
};

const SEASONS = ['Spring', 'Summer', 'Fall'];
export const termOrder = (term: string) => {
  const [season, year] = term.split(' ');
  return Number(year) * 3 + SEASONS.indexOf(season);
};

/** UH semesters, oldest first, after the credit that came from somewhere else */
export function semesters(attempts: Attempt[]): Semester[] {
  const groups = Map.groupBy(attempts, attempt => attempt.transfer ? undefined : attempt.term);
  const before: Attempt[] = [];
  return [...groups].sort(([a], [b]) => (a ? termOrder(a) : 0) - (b ? termOrder(b) : 0)).map(([term, own]) => {
    before.push(...own);
    return { term, attempts: own, own: gpaOf(own), overall: gpaOf(before) };
  });
}

export const attemptKey = ({ code, term }: Pick<Attempt, 'code' | 'term'>) => `${code}|${term ?? ''}`;

export type Teacher = {
  name?: string;
  /** "picked" by the student, or the "only" one UH has on record for that semester */
  source?: 'picked' | 'only';
  /** Who else it can be */
  options: string[];
};

/** Transcripts do not name professors. UH's grade records do, by course and semester. */
export function teacherOf(attempt: Attempt, taught: Record<string, Taught>, picked: Record<string, string> = {}): Teacher {
  const options = attempt.term && !attempt.transfer ? taught[attempt.code]?.[attempt.term] ?? [] : [];
  const own = picked[attemptKey(attempt)];
  if (own) return { name: own, source: 'picked', options };
  return options.length === 1 ? { name: options[0], source: 'only', options } : { options };
}

export type Compared = { mine: number; usual: number; /** The average is this professor's, not the whole course's */ with?: string };

/** The student's grade next to the usual one, or null when either is missing */
export function compare(attempt: Attempt, teacher: Teacher, grades: GradesByCourse, professors: Record<string, Professor[]>): Compared | null {
  if (attempt.transfer || !attempt.grade || !(attempt.grade in POINTS)) return null;
  const mine = POINTS[attempt.grade];
  const professor = teacher.name && professors[attempt.code]?.find(other => other.name === teacher.name);
  if (professor) return { mine, usual: professor.gpa, with: professor.name };
  const usual = grades[attempt.code]?.gpa;
  return usual === undefined ? null : { mine, usual };
}

export type Subject = Gpa & { subject: string; classes: number };

/** The GPA in each subject with two or more graded classes, most credits first */
export function subjects(attempts: Attempt[]): Subject[] {
  const graded = attempts.filter(a => !a.transfer && a.grade !== undefined && a.grade in POINTS);
  return [...Map.groupBy(graded, a => a.code.split(' ')[0])]
    .map(([subject, own]) => ({ subject, classes: own.length, ...gpaOf(own) }))
    .filter(subject => subject.classes > 1)
    .sort((a, b) => b.hours - a.hours);
}

/** Failed or dropped, and not passed or taken again since */
export function unfinished(attempts: Attempt[]): Attempt[] {
  const settled = new Set(attempts.filter(a => a.status === 'passed' || a.status === 'taking').map(a => a.code));
  return [...new Map(attempts.filter(a => !settled.has(a.code)).map(a => [a.code, a])).values()];
}

/** Credits of everything passed, each course once */
export const earned = (attempts: Attempt[]) =>
  [...new Map(attempts.filter(a => a.status === 'passed').map(a => [a.code, a.credits])).values()].reduce((sum, credits) => sum + credits, 0);

/** What UH calls a student with this many credits */
export const standingOf = (credits: number) => credits >= 90 ? 'Senior' : credits >= 60 ? 'Junior' : credits >= 30 ? 'Sophomore' : 'Freshman';

const plain = (text: string) => ` ${text.toLowerCase().replace(/&/g, ' and ').replace(/\./g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

// "Natural Sciences & Mathematics" is a college, not a mathematics major
const COLLEGE = / (nat|natural) (sci|science|sciences) (and )?(math|mathematics) /g;

/** The major a transcript names, if it names one UH has a plan for. The latest "Plan" or "Major" line wins. */
export function guessMajor<T extends Major>(programs: string[], majors: T[]): T | undefined {
  const lines = programs.toReversed().filter(line => !/transfer|applied toward/i.test(line)).map(line => plain(line).replace(COLLEGE, ' '));
  const sure = lines.filter(line => / (plan|major) /.test(line));
  for (const line of [...sure, ...lines]) {
    const named = majors.filter(m => line.includes(plain(m.major)));
    const longest = Math.max(...named.map(m => m.major.length));
    const best = named.filter(m => m.major.length === longest);
    const found = best.find(m => line.includes(plain(m.degree))) ?? best[0];
    if (found) return found;
  }
}
