import { gpaOf } from './gpa';
import type { Attempt, Transcript } from './transcript';

/** A student's grades. They are kept on the device, for all majors, and never go in a link. */
export type StudentRecord = {
  attempts: Attempt[];
  gpa?: number;
  /** UH credits with a grade */
  hours?: number;
  /** The GPA they want to graduate with */
  target?: number;
};

export const NO_RECORD: StudentRecord = { attempts: [] };

/** UH's printed GPA wins over the one counted here */
export function recordOf({ attempts, gpa }: Transcript, target?: number): StudentRecord {
  const own = gpaOf(attempts);
  return { attempts, target, hours: own.hours || undefined, gpa: gpa ?? (own.hours > 0 ? Math.round(own.gpa * 1000) / 1000 : undefined) };
}
