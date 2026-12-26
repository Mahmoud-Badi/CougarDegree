import { buildDegreeMap } from './degreeMap';
import { rowLabel } from './names';
import type { Courses, Degree } from './types';

/** The outline of a degree map, small enough to send for every major: labels per semester, and arrows between them */
export type Shape = { terms: string[][]; links: [string, string][] };

export function shapeOf(degree: Degree, courses: Courses): Shape {
  const map = buildDegreeMap(degree, courses);
  const terms = degree.terms.map((_, t) => map.nodes.filter(node => node.term === t).map(node => rowLabel(node).split(' or ')[0].split(' + ')[0]));
  const links = map.nodes.flatMap(node => [...new Set(node.needs.flat().map(n => n.node))]
    .filter(from => map.byId.get(from)!.term < node.term)
    .map((from): [string, string] => [from, node.id]));
  return { terms, links };
}
