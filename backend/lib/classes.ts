import { struggled, type Grades, type Professor } from './grades';

/** How a class is held. "-exams" means online, with the exams on campus. */
export type How = 'person' | 'hybrid' | 'hyflex' | 'hyflex-exams' | 'online' | 'online-exams' | 'live' | 'live-exams' | 'own';

/** One class students can sign up for, written by importer/schedule.py */
export type ClassInfo = {
  /** The class number myUH asks for */
  n: string;
  /** LEC, LAB, SEM and so on */
  kind: string;
  how: How;
  /** Seats left. None when UH closed the class. */
  open: number;
  seats: number;
  /** Days as digits from Monday (0), then start and end in minutes. Missing when there is no set time. */
  when?: [days: string, from: number, to: number];
  /** UH's code for a shorter session, when it is not the full semester */
  session?: string;
  /** First and last day. Missing in spring and fall when it is the full semester. */
  dates?: [string, string];
  who?: string;
  where?: string;
  campus?: string;
  /** The subject of a "selected topics" class */
  topic?: string;
};
export type TermClasses = { dates: [string, string]; courses: Record<string, ClassInfo[]> };
export type ClassFile = { checked: string; terms: Record<string, TermClasses> };
/** For every semester and course: how many classes there are, and how many have seats left */
export type Offered = { checked: string; terms: Record<string, Record<string, [classes: number, open: number]>> };

const HOW: Record<How, string> = {
  person: 'In person', hybrid: 'Part online, part in person', hyflex: 'In person or online', 'hyflex-exams': 'In person or online, exams on campus',
  online: 'Online, no set time', 'online-exams': 'Online, no set time, exams on campus', live: 'Online at a set time', 'live-exams': 'Online at a set time, exams on campus', own: 'On your own'
};
const KINDS: Record<string, string> = { LEC: 'Lecture', LAB: 'Lab', SEM: 'Seminar', REC: 'Recitation', PRA: 'Practicum', PCO: 'Practicum', CLN: 'Clinical', STU: 'Studio', THE: 'Thesis' };
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export const howText = (info: ClassInfo) => HOW[info.how];
export const kindText = (kind: string) => KINDS[kind] ?? 'Class';
export const clock = (minutes: number) => `${(Math.floor(minutes / 60) + 11) % 12 + 1}${minutes % 60 ? `:${String(minutes % 60).padStart(2, '0')}` : ''}${minutes < 720 ? 'am' : 'pm'}`;
export const daysText = (days: string) => [...days].map(day => DAYS[Number(day)]).join(' ');
/** "Tu Th 1pm to 2:30pm" */
export const timeText = ({ when, how }: ClassInfo) => when ? `${daysText(when[0])} ${clock(when[1])} to ${clock(when[2])}` : how.startsWith('online') ? 'No set time' : 'Time not posted';
/** Online classes already say that there is no set time */
export const hasTime = ({ when, how }: ClassInfo) => when !== undefined || !how.startsWith('online');
/** "Mar 22 to May 11" */
export const datesText = ([from, to]: [string, string]) => [from, to].map(day => new Date(`${day}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })).join(' to ');

/** Two classes at the same time on the same day, in weeks that both run */
export function overlap(a: ClassInfo, b: ClassInfo): boolean {
  if (!a.when || !b.when) return false;
  if (a.dates && b.dates && (a.dates[1] < b.dates[0] || b.dates[1] < a.dates[0])) return false;
  return [...a.when[0]].some(day => b.when![0].includes(day)) && a.when[1] < b.when[2] && b.when[1] < a.when[2];
}

/** The classes a student signs up for together to take one course: a lecture, and its lab if it has one */
export type Bundle = ClassInfo[];

/** Every way to take a course. A lecture and a lab with the same professor belong together when UH lists such pairs. */
export function bundlesOf(classes: ClassInfo[]): Bundle[] {
  const kinds = [...Map.groupBy(classes, one => one.kind).values()].sort((a, b) => Number(b[0].kind === 'LEC') - Number(a[0].kind === 'LEC'));
  return kinds.reduce<Bundle[]>((bundles, next) => bundles.flatMap(bundle => {
    if (bundle.length === 0) return next.map(one => [one]);
    const together = next.filter(one => one.dates?.join() === bundle[0].dates?.join());
    const same = together.filter(one => one.who && one.who === bundle[0].who);
    return (same.length > 0 ? same : together).filter(one => !bundle.some(other => overlap(one, other))).map(one => [...bundle, one]);
  }), [[]]).filter(bundle => bundle.length === kinds.length && bundle.length > 0);
}

export type Wishes = {
  /** No class starts before this minute or ends after that one */
  from: number;
  to: number;
  /** Days to keep free, as digits */
  free: string;
  online: 'any' | 'no' | 'only';
  /** Also classes without seats left */
  full: boolean;
};
export const NO_WISHES: Wishes = { from: 0, to: 24 * 60, free: '', online: 'any', full: false };

const isOnline = ({ how }: ClassInfo) => how.startsWith('online') || how.startsWith('live');

export function suits(info: ClassInfo, wishes: Wishes): boolean {
  if (!wishes.full && info.open === 0) return false;
  if (wishes.online === 'no' && isOnline(info)) return false;
  if (wishes.online === 'only' && !isOnline(info)) return false;
  // a time that is not posted yet can turn out to be any time
  if (!info.when) return true;
  return info.when[1] >= wishes.from && info.when[2] <= wishes.to && ![...info.when[0]].some(day => wishes.free.includes(day));
}

export type Past = { gpa: number; rate: number };
export const pastOf = (professors: Professor[] | undefined, name: string | undefined): Past | null => {
  const found = name ? professors?.find(one => one.name === name) : undefined;
  return found ? { gpa: found.gpa, rate: struggled(found.counts) } : null;
};

/** One course to fit in the week */
export type Wanted = {
  code: string;
  credits: number;
  classes: ClassInfo[];
  professors?: Professor[];
  course?: Grades;
  /** The professor the student already picked */
  professor?: string;
  /** Class numbers that have to stay */
  keep?: string[];
};
export type Week = { picks: Record<string, Bundle>; score: number };
export type Weeks = { weeks: Week[]; /** Courses no class suits, and why */ stuck: { code: string; why: 'none' | 'full' | 'wishes' | 'overlap' }[] };

/** An unknown professor is taken as a little below the course average, so a known good one wins */
const UNKNOWN = .1;
const TYPICAL = 3;
/** Enough to look at every week for most plans, without stopping the page on the biggest ones */
const STEPS = 100_000;

function scoreOf(bundle: Bundle, { professors, course, professor, keep }: Wanted): number {
  const { who } = bundle[0];
  return (keep ? 100 : 0) + (pastOf(professors, who)?.gpa ?? (course?.gpa ?? TYPICAL) - UNKNOWN) + (professor && who === professor ? 10 : 0)
    + (bundle.every(one => one.when || one.how.startsWith('online')) ? 0 : -.3);
}

/**
 * The best weeks without two classes at once: the ones whose professors gave the highest grades in the
 * same course, weighted by credits. Courses that cannot fit are left out and reported.
 */
export function buildWeeks(wanted: Wanted[], wishes: Wishes, limit = 5): Weeks {
  const stuck: Weeks['stuck'] = [];
  const rows = wanted.flatMap(want => {
    const all = bundlesOf(want.classes);
    const kept = want.keep?.length ? all.filter(bundle => bundle.map(one => one.n).join() === want.keep!.join()) : [];
    const fits = kept.length > 0 ? kept : all.filter(bundle => bundle.every(one => suits(one, wishes)));
    if (fits.length === 0) {
      stuck.push({ code: want.code, why: all.length === 0 ? 'none' : !wishes.full && all.every(bundle => bundle.some(one => one.open === 0)) ? 'full' : 'wishes' });
      return [];
    }
    // classes that only differ in room or seats give the same week, so the one with the most seats stands for them
    const alike = Map.groupBy(fits, bundle => bundle.map(one => [one.who, one.when, one.dates, one.how, one.topic, one.campus].join('|')).join('+'));
    const options = [...alike.values()].map(same => same.reduce((best, next) => next[0].open > best[0].open ? next : best))
      .map(bundle => ({ bundle, score: scoreOf(bundle, want) * want.credits })).sort((a, b) => b.score - a.score);
    return [{ code: want.code, options }];
  }).sort((a, b) => a.options.length - b.options.length);

  // when they cannot all fit, leave out as few as possible, and the ones that cost the week the least
  for (let out = 0; out < rows.length; out++) {
    const tries = pickSome(rows.length, out).map(left => ({ left, weeks: searchWeeks(rows.filter((_, r) => !left.includes(r)), limit) })).filter(one => one.weeks.length > 0);
    if (tries.length === 0) continue;
    const { left, weeks } = tries.reduce((best, next) => next.weeks[0].score > best.weeks[0].score ? next : best);
    return { weeks, stuck: [...stuck, ...left.map(r => ({ code: rows[r].code, why: 'overlap' as const }))] };
  }
  return { weeks: [], stuck };
}

/** Every way to pick some of the first numbers: 3 and 2 give [0, 1], [0, 2] and [1, 2] */
const pickSome = (count: number, some: number, from = 0): number[][] => some === 0 ? [[]]
  : Array.from({ length: Math.max(0, count - from) }, (_, i) => from + i).flatMap(first => pickSome(count, some - 1, first + 1).map(rest => [first, ...rest]));

type Row = { code: string; options: { bundle: Bundle; score: number }[] };

/** The best combinations with one option of every row and no overlap */
function searchWeeks(rows: Row[], limit: number): Week[] {
  // the most that the rows after each one can still add
  const rest = rows.map((_, i) => rows.slice(i).reduce((total, row) => total + row.options[0].score, 0));
  const found: Week[] = [];
  let steps = 0;
  const go = (i: number, picked: Bundle[], score: number) => {
    if (i === rows.length) {
      found.push({ score, picks: Object.fromEntries(rows.map((row, r) => [row.code, picked[r]])) });
      found.sort((a, b) => b.score - a.score).splice(limit);
      return;
    }
    for (const { bundle, score: own } of rows[i].options) {
      if (++steps > STEPS) return;
      // options are sorted, so nothing after this one can beat the weeks already found either
      if (found.length === limit && score + own + (rest[i + 1] ?? 0) <= found[limit - 1].score) return;
      if (picked.some(other => other.some(a => bundle.some(b => overlap(a, b))))) continue;
      go(i + 1, [...picked, bundle], score + own);
    }
  };
  go(0, [], 0);
  return found;
}

/** The picked classes of the courses planned in a semester. One that UH has taken off its list is gone. */
export function pickedIn(saved: Record<string, string[]>, term: string, codes: string[], classes: Record<string, ClassInfo[]>): Record<string, Bundle> {
  return Object.fromEntries(codes.flatMap(code => {
    const [when, ...numbers] = saved[code] ?? [];
    const bundle = when === term ? numbers.flatMap(n => classes[code]?.find(one => one.n === n) ?? []) : [];
    return bundle.length > 0 && bundle.length === numbers.length ? [[code, bundle]] : [];
  }));
}

/** The pairs of picked courses that meet at the same time */
export const clashes = (picks: Record<string, Bundle>): [string, string][] => {
  const all = Object.entries(picks);
  return all.flatMap(([code, bundle], i) => all.slice(i + 1).filter(([, other]) => bundle.some(a => other.some(b => overlap(a, b)))).map(([other]): [string, string] => [code, other]));
};

/** UH's own page for one course, with the seats as they are now */
export function seatsUrl(code: string, term: string, session = '1'): string {
  const [subject, number] = code.split(' ');
  const [season, year] = term.split(' ');
  // UH numbers its semesters: Spring 2027 is 2310, Summer 2027 is 2320, Fall 2027 is 2330
  const id = 2310 + (Number(year) - 2027) * 30 + ['Spring', 'Summer', 'Fall'].indexOf(season) * 10;
  return `https://classbrowser.uh.edu/?${new URLSearchParams({ session: `${id}:${session}`, career: 'UGRD', subject, catalog_nbr: number })}`;
}
