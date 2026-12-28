import { gpaOf } from './gpa';
import { statusOf, type Attempt, type Transcript } from './transcript';

/** A student's grades. They are kept on the device, for all majors, and never go in a link. */
export type StudentRecord = {
  attempts: Attempt[];
  gpa?: number;
  /** UH credits with a grade */
  hours?: number;
  /** The GPA their transcript prints, to check the reading against */
  printed?: number;
  /** The credits behind that GPA */
  printedHours?: number;
  /** The minors and majors on their transcript, as printed */
  minors?: string[];
  plans?: string[];
  /** Records from before a transcript could name several */
  minor?: string;
  /** Their transcript marks the core as completed */
  coreDone?: true;
  /** Drops UH counts toward the limit of six */
  drops?: number;
  /** The GPA they want to graduate with */
  target?: number;
  /** Professors the student picked, by course and semester */
  professors?: Record<string, string>;
};

export const NO_RECORD: StudentRecord = { attempts: [] };

/** A record the transcript page hands to the planner, also when the browser stores nothing */
export const handoff: { record?: StudentRecord } = {};

export const minorsOf = ({ minors, minor }: StudentRecord): string[] => minors ?? (minor ? [minor] : []);

const count = (attempts: Attempt[]) => {
  const own = gpaOf(attempts);
  return { hours: own.hours || undefined, gpa: own.hours > 0 ? Math.round(own.gpa * 1000) / 1000 : undefined };
};

/** UH's printed GPA wins over the one counted here */
export function recordOf({ attempts, gpa, hours, minors, plans, coreDone, drops }: Transcript, old: StudentRecord = NO_RECORD): StudentRecord {
  const counted = count(attempts);
  return { attempts, target: old.target, professors: old.professors, hours: counted.hours, gpa: gpa ?? counted.gpa, printed: gpa, printedHours: hours, minors, plans, coreDone, drops };
}

/** The record after the student corrects a grade, or takes a class out with null */
export function withGrade(record: StudentRecord, index: number, grade: string | undefined | null): StudentRecord {
  const attempts = grade === null ? record.attempts.filter((_, i) => i !== index)
    : record.attempts.map((attempt, i) => i === index ? { ...attempt, grade, status: statusOf(grade, true) } : attempt);
  return { ...record, attempts, ...count(attempts) };
}

export type Mismatch = { printed: number; counted: number; printedHours?: number; countedHours: number };

/**
 * How far the classes that were read are from the printed totals. Null when they agree. A missed one-credit
 * class hardly moves the GPA, so the credits are compared too.
 */
export function mismatch({ attempts, printed, printedHours }: StudentRecord): Mismatch | null {
  const { gpa: counted, hours: countedHours = 0 } = count(attempts);
  if (printed === undefined || counted === undefined) return null;
  const same = Math.abs(counted - printed) < .015 && (printedHours === undefined || Math.abs(countedHours - printedHours) < .5);
  return same ? null : { printed, counted, printedHours, countedHours };
}
