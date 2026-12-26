import coursesJson from '../public/data/courses.json';
import degreesJson from '../public/data/degrees.json';
import type { Courses, Degree } from './types';

// The files written by importer/build.py. Import this on the server only: it is about 1 MB.
export const courses = coursesJson as unknown as Courses;
export const degrees = degreesJson as unknown as Degree[];

export const SUBJECTS = new Set(Object.keys(courses).map(code => code.split(' ')[0]));
