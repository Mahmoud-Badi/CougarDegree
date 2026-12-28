import classesJson from '../public/data/classes.json';
import coursesJson from '../public/data/courses.json';
import degreesJson from '../public/data/degrees.json';
import gradesJson from '../public/data/grades.json';
import minorsJson from '../public/data/minors.json';
import professorsJson from '../public/data/professors.json';
import taughtJson from '../public/data/taught.json';
import type { ClassFile } from './classes';
import type { GradesByCourse, Professor, Taught } from './grades';
import type { Major } from './majors';
import type { Minor } from './minors';
import type { Courses, Degree } from './types';

// The files written by the importer. Import this on the server only: it is about 5 MB.
export const classes = classesJson as unknown as ClassFile;
export const courses = coursesJson as unknown as Courses;
export const degrees = degreesJson as unknown as Degree[];
export const grades = gradesJson as unknown as GradesByCourse;
export const professors = professorsJson as unknown as Record<string, Professor[]>;
export const taught = taughtJson as unknown as Record<string, Taught>;
export const minors = minorsJson as Minor[];

export const SUBJECTS = new Set(Object.keys(courses).map(code => code.split(' ')[0]));
export const majors: Major[] = degrees.map(({ id, degree, major, track, college, credits }) => ({ id, degree, major, track, college, credits }));
