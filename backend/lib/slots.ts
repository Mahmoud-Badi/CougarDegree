import { struggled, sum, type Counts, type Grades, type GradesByCourse, type Professor } from './grades';
import { isCapstone } from './capstone';
import { counts, forMinor, type Minor } from './minors';
import { labOf } from './passed';
import type { Node } from './degreeMap';
import type { Courses } from './types';

/** What can go in an open row such as "COSC Advanced Elective" */
export type Slot = {
  codes: string[];
  /** Says what the list holds, in words */
  about: string;
  /** Any course of a level, so the list is only a start */
  wide?: boolean;
  /** UH's catalog itself says these count */
  official?: boolean;
};

/** Rows that name a subject in words instead of its code */
const NAMES: [RegExp, string[]][] = [
  [/bioch(emical|emistry)/i, ['BCHS']],
  [/\bbiology\b/i, ['BIOL']],
  [/\bchemistry\b/i, ['CHEM']],
  [/\bphysics\b/i, ['PHYS']],
  [/\bgeo(logy|science)\b/i, ['GEOL']],
  [/\bmath(ematics)?\b(?!.*reasoning)/i, ['MATH']],
  [/\bart history\b/i, ['ARTH']],
  [/\b(related|fundamental) arts\b/i, ['ARTS']],
  [/\bdance\b/i, ['DANC']],
  [/\btheatre\b/i, ['THEA']],
  [/\bindustrial design\b/i, ['INDS']],
  [/\binterior architecture\b/i, ['INAR']],
  [/\bpetroleum\b/i, ['PETR']],
  [/\bBSCE\b/, ['CIVE']],
  [/\bCpE\b/, ['ECE']],
  [/\bbusiness course\b/i, ['ACCT', 'BUSI', 'ENTR', 'FINA', 'INTB', 'MANA', 'MARK', 'MIS', 'SCM']]
];
const LANGUAGES = ['ARAB', 'CHIN', 'FREN', 'GERM', 'GREK', 'HIND', 'ITAL', 'JAPN', 'KORE', 'LATI', 'RUSS', 'SPAN', 'VIET'];

const subjectOf = (code: string) => code.split(' ')[0];
const numberOf = (code: string) => code.split(' ')[1];

/** "3000-4000 level" and "43xx" become a test of the course number */
function levelIn(title: string): { fits: (number: string) => boolean; words: string } | null {
  const patterns = [...title.matchAll(/\b[1-5][\dx]{2}x\b/gi)].map(([text]) => text.toLowerCase());
  if (patterns.length > 0) {
    const tests = patterns.map(text => new RegExp(`^${text.replaceAll('x', '\\d')}$`));
    return { fits: number => tests.some(test => test.test(number)), words: `numbered ${[...new Set(patterns)].join(' or ')}` };
  }
  const levels = [...title.matchAll(/\b([1-5])000\b/g)].map(([, digit]) => Number(digit));
  if (levels.length > 0) {
    const low = Math.min(...levels);
    const high = /or higher/i.test(title) ? 4 : Math.max(...levels);
    const words = low === 1 && high === 4 ? 'of any level' : low === high ? `at the ${low}000 level` : `from ${low}000 to ${high}999`;
    return { fits: number => Number(number[0]) >= low && Number(number[0]) <= high, words };
  }
  if (/\b(advanced|adv\.|upper)/i.test(title)) return { fits: number => number >= '3000' && number < '5000', words: 'from 3000 to 4999' };
  return null;
}

const listed = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/**
 * The courses that fit an open row, going by its name: a core area, a language, the science list, a minor or capstone,
 * a subject with a level, or any course for a free elective. Null when the name does not say enough.
 */
export function slotFor(node: Node, courses: Courses, minors: Minor[] = [], major = ''): Slot | null {
  if (node.item.options) return null;
  const { title } = node;
  const all = Object.keys(courses);
  const inCore = (...areas: string[]) => all.filter(code => courses[code].core?.some(area => areas.includes(area)));
  const some = (codes: string[], about: string, wide?: boolean): Slot | null => {
    // a 3 credit row takes a course of 3 or 4 credits, unless hardly any has that size
    const sized = codes.filter(code => courses[code].credits >= node.credits && courses[code].credits <= node.credits + 1);
    const fits = sized.length >= 3 ? sized : codes;
    return fits.length > 0 ? { codes: fits, about, wide } : null;
  };

  if (node.item.core) return { codes: inCore(node.item.core), about: 'courses UH approved for this core area', official: true };
  if (/natural science/i.test(title)) {
    const lab = /\blab/i.test(title);
    const lectures = inCore('30').filter(code => !/non-science|informed citizen/i.test(courses[code].title)
      && !(/physics/i.test(major) && code.startsWith('PHYS')) // UH's checklist: "cannot be other physics courses"
      && (lab ? labOf(code) in courses && courses[code].credits + courses[labOf(code)].credits >= node.credits : courses[code].credits >= node.credits));
    return some(lectures, `science lectures from the core${lab ? ' that have a lab' : ''}`);
  }
  if (/^writing in the disciplines/i.test(title)) return some(inCore('81'), 'core courses for Writing in the Disciplines');
  if (/^life & physical science/i.test(title)) return some(inCore('30'), 'core courses for Life & Physical Sciences');
  if (/^math, math reasoning or science/i.test(title)) return some(inCore('20', '30', '90'), 'core courses in math, math reasoning and science');
  if (/^(math )?math reasoning/i.test(title) || /^mathematics(\/reasoning)? core/i.test(title)) return some(inCore('20', '90'), 'core courses in math and math reasoning');

  const either = /elective or minor/i.test(title);
  const listing = minors.filter(minor => minor.rules?.some(rule => rule.from.length > 0));
  if ((forMinor(node) && !either || isCapstone(node)) && listing.length > 0) {
    const rules = listing.flatMap(minor => minor.rules!);
    const level = levelIn(title);
    const slot = some(all.filter(code => rules.some(rule => counts(rule, code)) && (!level || level.fits(numberOf(code)))),
      `courses for your ${listed(listing.map(minor => minor.name))} minor${listing.length > 1 ? 's' : ''}`);
    if (slot || !isCapstone(node)) return slot;
  }
  if (forMinor(node) && !either) return null;

  if (/foreign language/i.test(title) && !/ or free/i.test(title)) {
    const first = /elementary|1000/i.test(title);
    const second = /intermediate|2000/i.test(title);
    const part = title.match(/\b(I{1,2})$/)?.[1];
    return some(all.filter(code => {
      const name = courses[code].title;
      if (!LANGUAGES.includes(subjectOf(code)) || numberOf(code) >= '3000') return false;
      const starts = /^(elementary|beginning)\b/i.test(name);
      const middle = /^intermediate\b/i.test(name);
      return (first ? starts : second ? middle : starts || middle) && (!part || name.endsWith(` ${part}`));
    }), 'language courses that fit this step');
  }

  if (!/\bnon[- /]|reasoning list/i.test(title)) {
    const known = new Set(all.map(subjectOf));
    const coded = [...title.matchAll(/\b[A-Z]{2,4}\b/g)].map(([word]) => word).filter(word => known.has(word));
    const subjects = [...new Set(coded.length > 0 ? coded : NAMES.filter(([name]) => name.test(title)).flatMap(([, codes]) => codes))];
    const level = levelIn(title);
    if (subjects.length > 0) {
      return some(all.filter(code => subjects.includes(subjectOf(code)) && (level ? level.fits(numberOf(code)) : numberOf(code) < '5000')),
        `${listed(subjects)} courses${level ? ` ${level.words}` : ''}`);
    }
  }

  const free = /\b(free|general) elective|^((approved )?general )?elective( course)?\b|^elective or minor|^advanced (course|elective)|^course, \d|^3000-4000 level course|or (approved )?(advanced )?elective$/i;
  if (free.test(title) && !/ARTH|lab$/i.test(title)) {
    const level = levelIn(title);
    return some(all.filter(code => level ? level.fits(numberOf(code)) : numberOf(code) < '5000'), `courses ${level?.words ?? 'of any level'}`, true);
  }
  return null;
}

/** Ensembles, lessons and studios count again every semester */
export const repeats = (node: Node) => /ensemble|lessons|chamber|combo|applied/i.test(node.title);

export type Ready = { state: 'ready' | 'unknown' } | { state: 'needs'; first: string[] };

/** Whether these courses are enough to take another one. `beside` holds the ones in the same semester. */
export function readyFor(code: string, courses: Courses, have: ReadonlySet<string>, beside: ReadonlySet<string> = new Set()): Ready {
  const course = courses[code];
  if (!course || course.year === 'map' || (!course.needs && course.prerequisites)) return { state: 'unknown' };
  // graduate courses take undergraduates only with approval
  if (!course.needs && numberOf(code) >= '5000') return { state: 'unknown' };
  // whoever is past Calculus I does not go back for algebra or precalculus
  const pastAlgebra = [...have].some(other => other.startsWith('MATH ') && other >= 'MATH 2413');
  const missing = (course.needs ?? []).filter(group => !group.some(entry => {
    const need = entry.replace('~', '');
    return have.has(need) || (entry.endsWith('~') && beside.has(need)) || (pastAlgebra && /^MATH (1|231[12])/.test(need));
  }));
  return missing.length === 0 ? { state: 'ready' } : { state: 'needs', first: missing.map(group => group[0].replace('~', '')) };
}

export type Sort = 'easiest' | 'average' | 'number';
/** Independent study, a thesis or an internship needs its own approval, so it never comes first */
const BY_ARRANGEMENT = /independent stud|thesis|internship|special prob|selected top|sel top|research project|practicum|cooperative|\bmajor\b/i;
/** Records end in Spring 2026, so nothing after Spring 2024 means two years without it */
const stopped = (last?: string) => last !== undefined && Number(last.split(' ')[1]) * 3 + ['Spring', 'Summer', 'Fall'].indexOf(last.split(' ')[0]) <= 2024 * 3;
export const notLately = (grades?: Grades) => stopped(grades?.last);
/** A class that only runs in the other season */
export const offSeason = (grades: Grades | undefined, term?: string) =>
  Boolean(grades?.only && term && !term.startsWith(grades.only) && !(term.startsWith('Summer') && grades.summer));
/** Among thousands of courses, the ones with few students are mostly for one major */
const CROWD = 300;

/**
 * Courses a student can take come first, then the ones with prerequisites to read, then the ones that need another course.
 * Inside each group, courses without grades go last, and so do the ones UH does not offer that semester. Before
 * its class list is out, that means out of season or no longer running.
 */
export function sortCourses(codes: string[], sort: Sort, courses: Courses, grades: GradesByCourse, ready: (code: string) => Ready, { wide = false, term, offered }: { wide?: boolean; term?: string; offered?: Record<string, unknown> } = {}): string[] {
  if (sort === 'number') return codes.toSorted((a, b) => a.localeCompare(b));
  const rows = codes.map(code => {
    const { counts, gpa = 0 } = grades[code] ?? {};
    const late = !counts || BY_ARRANGEMENT.test(courses[code].title) || (offered ? !(code in offered) : notLately(grades[code]) || offSeason(grades[code], term)) || (wide && sum(counts) < CROWD);
    return { code, group: { ready: 0, unknown: 2, needs: 4 }[ready(code).state] + Number(late), share: counts ? struggled(counts) : 2, gpa };
  });
  return rows.sort((a, b) => a.group - b.group || (sort === 'easiest' ? a.share - b.share : 0) || b.gpa - a.gpa || a.code.localeCompare(b.code)).map(row => row.code);
}

export type Note = { good: boolean; text: string };
const percent = (share: number) => `${Math.round(share * 100)}%`;
const FEW = 60;

/** What the grade records say about one professor in one course, next to everyone who taught it */
export function notesOn(professor: Professor, course?: Grades): Note[] {
  const notes: Note[] = [];
  const size = sum(professor.counts);
  if (course?.counts && course.gpa !== undefined && size < sum(course.counts)) {
    const higher = professor.gpa - course.gpa;
    if (Math.abs(higher) >= .2) notes.push({ good: higher > 0, text: `Grades run ${higher > 0 ? 'higher' : 'lower'} than the course average of ${course.gpa.toFixed(2)}` });
    const [own, usual] = [struggled(professor.counts), struggled(course.counts)];
    if (Math.abs(own - usual) >= .05) notes.push({ good: own < usual, text: `${own < usual ? 'Fewer' : 'More'} students got a D or an F, or dropped, than the usual ${percent(usual)}` });
    const dropped = (counts: Counts) => counts[5] / sum(counts);
    const drops = dropped(professor.counts) - dropped(course.counts);
    if (Math.abs(own - usual) < .05 && Math.abs(drops) >= .05) notes.push({ good: drops < 0, text: `${drops < 0 ? 'Fewer' : 'More'} students dropped than usual` });
  }
  if (stopped(professor.last)) notes.push({ good: false, text: `Has not taught it since ${professor.last}` });
  if (size < FEW) notes.push({ good: false, text: `Only ${size} students on record, so this can change a lot` });
  return notes.sort((a, b) => Number(b.good) - Number(a.good));
}

/** "Taught it in 4 of the last 5 springs", when that says something about the planned semester */
export function habitOf(name: string, taught: Record<string, string[]> | undefined, season: string): string | null {
  if (!taught) return null;
  const years = season === 'Fall' ? [2021, 2022, 2023, 2024, 2025] : season === 'Spring' ? [2022, 2023, 2024, 2025, 2026] : [];
  const times = years.filter(year => taught[`${season} ${year}`]?.includes(name)).length;
  if (years.length === 0) return null;
  return times === 0 ? `Not on record teaching it in ${season.toLowerCase()}` : `Taught it in ${times} of the last 5 ${season.toLowerCase()}s`;
}
