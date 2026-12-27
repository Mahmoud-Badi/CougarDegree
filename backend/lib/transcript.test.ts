import { expect, test } from 'vitest';
import coursesJson from '../public/data/courses.json';
import { after, averageFor, gpaOf, show } from './gpa';
import { mismatch, recordOf, withGrade } from './record';
import { lowGrades, readTranscript, settle } from './transcript';

const known = new Set(Object.keys(coursesJson));

// Made up, in the layout UH's student system prints
const TRANSCRIPT = `
University of Houston Unofficial Transcript
Transfer Credits
Transfer Credit from Houston Community College
Course Description Attempted Earned Grade Points
ENGL 1301 First Year Writing I 3.000 3.000 A 0.000
HIST 1301 The U.S. to 1877 3.000 3.000 TA 0.000
Beginning of Undergraduate Record
Fall Semester 2024
Course Description Attempted Earned Grade Points
COSC 1336 Computer Science & Programming 3.000 3.000 A- 11.010
MATH 2413 Calculus I 4.000 0.000 F 0.000
CHEM 1311 Fundamentals of Chemistry I 3.000 0.000 W 0.000
Term GPA: 1.573 Term Totals 7.000 3.000 7.000 11.010
Cum GPA: 1.573 Cum Totals 7.000 9.000 7.000 11.010
Spring Semester 2025
MATH 2413 Calculus I 4.000 4.000 B 12.000
GOVT 2305 U.S. Government 3.000 3.000 D+ 3.990
KIN 1304 Public Health Issues 3.000 3.000 S 0.000
Cum GPA: 1.929 Cum Totals
Fall Semester 2026
COSC 1437 Introduction to Programming 4.000 0.000 0.000
MATH 2414 Calculus II 4.000 0.000 0.000
`;

test('grades decide what a transcript course counts as', () => {
  const { attempts, gpa } = readTranscript(TRANSCRIPT, known);
  const { passed, taking, failed, dropped } = settle(attempts);
  expect(passed).toEqual(expect.arrayContaining(['ENGL 1301', 'HIST 1301', 'COSC 1336', 'MATH 2413', 'GOVT 2305']));
  expect(taking).toEqual(['COSC 1437', 'MATH 2414']); // "Calculus II" is not a grade of I
  expect(dropped).toEqual(['CHEM 1311']);
  expect(failed).toEqual([]); // the second try at MATH 2413 passed
  expect(lowGrades(attempts)).toEqual(['GOVT 2305']);
  expect(gpa).toBe(1.929);
});

test('the GPA counts every UH attempt and leaves transfer credit out', () => {
  const { attempts, gpa } = readTranscript(TRANSCRIPT, known);
  const own = gpaOf(attempts);
  expect(own.hours).toBe(14);
  expect(own.gpa).toBeCloseTo(gpa!, 3);
});

test('two columns on one line, a grade before the credits, and a plain list all read', () => {
  const two = readTranscript('COSC 1336 Comp Sci 3.00 3.00 B+ 9.99 MATH 2413 Calculus I 4.00 4.00 W 0.00', known).attempts;
  expect(two.map(a => [a.code, a.grade])).toEqual([['COSC 1336', 'B+'], ['MATH 2413', 'W']]);
  expect(readTranscript('MATH 2413 Calculus I B 4.00 4.00', known).attempts[0].grade).toBe('B');
  expect(settle(readTranscript('COSC 1336, MATH 2413, ENGL 1301', known).attempts).passed).toHaveLength(3);
  expect(readTranscript('Fall 2024 is on page 1301', known).attempts).toEqual([]);
});

test('what a target GPA asks for', () => {
  const now = { gpa: 3, hours: 60 };
  expect(averageFor(now, 3.5, 60)).toBeCloseTo(4);
  expect(averageFor(now, 3.6, 60)).toBeGreaterThan(4);
  expect(after(now, { gpa: 4, hours: 15 }).gpa).toBeCloseTo(3.2);
  expect([show(3.5), show(3.246), show(4)]).toEqual(['3.50', '3.246', '4.00']);
});

test('correcting a grade changes the GPA, and a reading that misses a class is noticed', () => {
  const record = recordOf(readTranscript(TRANSCRIPT, known));
  expect(mismatch(record)).toBeNull();
  const missing = { ...record, attempts: record.attempts.filter(a => a.grade !== 'F') };
  expect(mismatch(missing)?.printed).toBe(1.929);
  const failed = record.attempts.findIndex(a => a.grade === 'F');
  const fixed = withGrade(record, failed, 'A');
  expect(fixed.attempts[failed]).toMatchObject({ grade: 'A', status: 'passed' });
  expect(fixed.gpa).toBeGreaterThan(record.gpa!);
  expect(withGrade(record, failed, undefined).attempts[failed].status).toBe('taking');
  expect(withGrade(record, failed, null).attempts).toHaveLength(record.attempts.length - 1);
});
