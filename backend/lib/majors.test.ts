import { expect, test } from 'vitest';
import { degrees } from './data';
import { findCourses, findMajors, type CourseName } from './majors';

test.each([
  ['cs', 'Computer Science'], ['nurs', 'Nursing'], ['mech', 'Mechanical Engineering'], ['bio', 'Biology'],
  ['psych', 'Psychology'], ['biochem', 'Biochemical & Biophysical Sciences'], ['mis', 'Management Information Systems'],
  ['Computer Science', 'Computer Science'], ['finance', 'Finance']
])('"%s" finds %s first', (text, major) => {
  expect(findMajors(degrees, text)[0]?.major).toBe(major);
});

test('finds a degree type and a college', () => {
  expect(findMajors(degrees, 'psychology bs').map(d => d.id)).toContain('psychology-bs');
  expect(findMajors(degrees, 'business').length).toBeGreaterThan(5);
  expect(findMajors(degrees, 'zzzz')).toEqual([]);
});

test('finds courses by code or title', () => {
  const list: CourseName[] = [['COSC 1336', 'Computer Science and Programming'], ['COSC 1437', 'Introduction to Programming'], ['ACCT 2301', 'Principles of Financial Accounting']];
  expect(findCourses(list, 'cosc 13').map(c => c[0])).toEqual(['COSC 1336']);
  expect(findCourses(list, 'programming').map(c => c[0])).toEqual(['COSC 1336', 'COSC 1437']);
  expect(findCourses(list, 'financial acc').map(c => c[0])).toEqual(['ACCT 2301']);
});
