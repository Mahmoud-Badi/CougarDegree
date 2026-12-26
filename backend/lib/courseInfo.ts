import { courses, degrees } from './data';
import type { Degree } from './types';

const neededBy = new Map<string, string[]>();
for (const [code, course] of Object.entries(courses)) {
  for (const from of new Set(course.needs?.flat().map(entry => entry.replace('~', '')))) neededBy.set(from, [...(neededBy.get(from) ?? []), code]);
}

const majorsOf = new Map<string, Degree[]>();
for (const degree of degrees) {
  for (const code of new Set(degree.terms.flatMap(t => t.items.flatMap(i => i.options?.flat() ?? [])))) majorsOf.set(code, [...(majorsOf.get(code) ?? []), degree]);
}

export const coursesNeeding = (code: string) => neededBy.get(code) ?? [];
export const majorsWith = (code: string) => majorsOf.get(code) ?? [];
export const coursesOnMaps = [...majorsOf.keys()];

export const CORE_AREAS: Record<string, string> = {
  '10': 'Communication', '20': 'Mathematics', '30': 'Life & Physical Sciences', '40': 'Language, Philosophy & Culture', '50': 'Creative Arts',
  '60': 'American History', '70': 'Government/Political Science', '80': 'Social & Behavioral Sciences', '81': 'Writing in the Disciplines', '90': 'Math Reasoning'
};
