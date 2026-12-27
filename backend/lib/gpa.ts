import { POINTS, type Attempt } from './transcript';

export type Gpa = { gpa: number; hours: number };

/** UH averages every attempt at UH, repeats included. Transfer credit has no grade points. */
export function gpaOf(attempts: Attempt[]): Gpa {
  const graded = attempts.filter(a => !a.transfer && a.grade !== undefined && a.grade in POINTS);
  const hours = graded.reduce((sum, a) => sum + a.credits, 0);
  return { hours, gpa: hours === 0 ? 0 : graded.reduce((sum, a) => sum + POINTS[a.grade!] * a.credits, 0) / hours };
}

/** The GPA after more graded hours */
export const after = (now: Gpa, more: Gpa): Gpa => {
  const hours = now.hours + more.hours;
  return { hours, gpa: hours === 0 ? 0 : (now.gpa * now.hours + more.gpa * more.hours) / hours };
};

/** The average needed over the hours that are left. Above 4 means the target is out of reach. */
export const averageFor = (now: Gpa, target: number, left: number) => (target * (now.hours + left) - now.gpa * now.hours) / left;

/** "3.246" as UH prints it */
export const show = (gpa: number) => (Math.round(gpa * 1000) / 1000).toFixed(gpa * 100 % 1 > .001 ? 3 : 2);
