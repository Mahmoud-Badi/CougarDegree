import { buildDegreeMap } from './degreeMap';
import { matchCourses } from './passed';
import type { Courses, Degree } from './types';

export type Comparison = { degree: Degree; counted: number; left: number };

/** How many of the passed credits each degree would use, closest to done first */
export function compareDegrees(degrees: Degree[], courses: Courses, codes: string[], cores: string[] = []): Comparison[] {
  // a program for people who already have a degree or a license is not something to switch to
  return degrees.filter(degree => !degree.entry).map(degree => {
    const map = buildDegreeMap(degree, courses);
    const filled = new Set(Object.keys(matchCourses(map, courses, codes).rows));
    // core areas the student passed without naming the course
    for (const core of cores) {
      const row = map.nodes.find(node => node.item.core === core && !filled.has(node.id));
      if (row) filled.add(row.id);
    }
    const counted = map.nodes.reduce((sum, node) => sum + (filled.has(node.id) ? node.credits : 0), 0);
    return { degree, counted, left: degree.credits - counted };
  }).sort((a, b) => a.left - b.left || a.degree.id.localeCompare(b.degree.id));
}
