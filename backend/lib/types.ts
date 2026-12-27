export type Season = 'Fall' | 'Spring' | 'Summer';

/** One row of a UH degree map: named courses, or a slot such as "Creative Arts" */
export type Item = {
  credits: number;
  creditsMax?: number;
  /** Choices for this row. A choice is usually one course, sometimes a lecture with its lab. */
  options?: string[][];
  /** Core area code, for rows any approved core course can fill */
  core?: string;
  title?: string;
  /** A course the student takes on top of the degree, such as for a minor */
  added?: boolean;
};

export type Degree = {
  id: string;
  degree: string;
  major: string;
  track: string;
  college: string;
  department: string;
  credits: number;
  source: string;
  /** Year of the map or degree plan the rows come from */
  year: string;
  /** Who can enter, for programs a new student cannot start */
  entry?: string;
  note?: string;
  terms: { season: Season; year: number; items: Item[] }[];
  /** Prerequisites UH's own map does not follow, by course and group number */
  loose?: Record<string, Record<string, 'together' | 'any'>>;
};

export type Course = {
  title: string;
  credits: number;
  /** Catalog the facts come from, or "map" when only the degree map names the course */
  year: '2024-2025' | '2026-2027' | 'map';
  /** Every group needs one of its courses. "~" means the same semester is fine. */
  needs?: string[][];
  prerequisites?: string;
  corequisites?: string;
  core?: string[];
  /** Credits that junior, senior or sophomore standing asks for */
  standing?: number;
};

export type Courses = Record<string, Course>;
