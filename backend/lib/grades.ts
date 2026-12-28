import type { Node } from './degreeMap';
import type { Season } from './types';

/** How many students got an A, B, C, D or F, and how many dropped */
export type Counts = [a: number, b: number, c: number, d: number, f: number, dropped: number];

/** One course over the last five school years, written by importer/grades.py */
export type Grades = {
  gpa?: number;
  /** Missing when fewer than 20 grades are on record */
  counts?: Counts;
  /** The course has only run in this season */
  only?: 'Fall' | 'Spring';
  /** It usually runs in summer too */
  summer?: boolean;
  /** The latest semester on record */
  last?: string;
};
export type GradesByCourse = Record<string, Grades>;
export type Professor = { name: string; last: string; gpa: number; counts: Counts };
/** Who taught one course, by semester: { "Fall 2024": ["Jaspal Subhlok"] } */
export type Taught = Record<string, string[]>;

export const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

/** Share of students who got a D or an F, or dropped */
export const struggled = (counts: Counts) => sum(counts.slice(3)) / sum(counts);

export type Level = 'low' | 'medium' | 'high';
/** On UH's maps about 1 course in 12 is high and 1 in 5 is medium */
export const levelOf = (rate: number): Level => rate >= .2 ? 'high' : rate >= .1 ? 'medium' : 'low';

/** 0.39 becomes "2 in 5", and small shares become "1 in 25" */
export function oneIn(rate: number): string {
  if (rate < .005) return 'Almost none';
  if (rate < .28) return `About 1 in ${Math.round(1 / rate)}`;
  const [top, bottom] = [[1, 3], [2, 5], [1, 2], [3, 5], [2, 3], [3, 4]]
    .reduce((best, next) => Math.abs(next[0] / next[1] - rate) < Math.abs(best[0] / best[1] - rate) ? next : best);
  return `About ${top} in ${bottom}`;
}

const hours = (code: string) => Number(code.split(' ')[1][1]) || 1;

/** The rate of a row: its courses weighted by credits, or null when there is nothing to go on */
export function rateOf(node: Node, grades: GradesByCourse, used?: string): number | null {
  const known = (used ? [used] : node.codes).flatMap(code => {
    const counts = grades[code]?.counts;
    return counts ? [{ hours: hours(code), rate: struggled(counts) }] : [];
  });
  return known.length === 0 ? null : sum(known.map(c => c.hours * c.rate)) / sum(known.map(c => c.hours));
}

export type Weight = 'light' | 'normal' | 'heavy';
/** For electives and courses without grades: about the average on UH's maps */
const TYPICAL = .08;

/** Credits, counted up to double when many students struggle in the course */
export const loadOf = (credits: number, rate: number | null) => credits * (1 + 2 * (rate ?? TYPICAL));

/**
 * Compared with the semesters UH prints on its own maps: about 1 in 6 of those is heavy and
 * 1 in 10 is light. A summer is held to half of that.
 */
export function weigh(load: number, season: Season): Weight {
  const scale = season === 'Summer' ? .5 : 1;
  return load >= 20.5 * scale ? 'heavy' : load < 16.5 * scale ? 'light' : 'normal';
}
