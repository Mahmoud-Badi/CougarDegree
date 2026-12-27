import { expect, test } from 'vitest';
import { courses, degrees, grades, majors, professors, taught } from './data';
import { linesOf, type Word } from './pdfLines';
import { compare, earned, guessMajor, semesters, subjects, teacherOf, unfinished } from './report';
import { readTranscript } from './transcript';

const known = new Set(Object.keys(courses));
// Made up, in the layout UH's student system prints
const { attempts, programs } = readTranscript(`
University of Houston Unofficial Transcript
Program: Natural Science & Mathematics
Plan: Computer Science BS Major
Transfer Credit from Houston Community College
Fall Semester 2023
ENGL 1301 First Year Writing I 3.000 3.000 A 0.000
Beginning of Undergraduate Record
Fall Semester 2024
COSC 1336 Computer Science & Programming 3.000 3.000 A 12.000
MATH 2413 Calculus I 4.000 0.000 F 0.000
CHEM 1311 Fundamentals of Chemistry I 3.000 0.000 W 0.000
2025 Spring
MATH 2413 Calculus I 4.000 4.000 B 12.000
Summer Semester 2024
COSC 1437 Introduction to Programming 4.000 4.000 B+ 13.320
Fall Semester 2026
MATH 2414 Calculus II 4.000 0.000 0.000
`, known);
const find = (code: string, grade?: string) => attempts.find(a => a.code === code && (!grade || a.grade === grade))!;

test('every class stays under its own semester, in order, with transfer credit first', () => {
  const list = semesters(attempts);
  expect(list.map(s => s.term)).toEqual([undefined, 'Summer 2024', 'Fall 2024', 'Spring 2025', 'Fall 2026']);
  expect(list[0].attempts.map(a => a.code)).toEqual(['ENGL 1301']); // it sits under "Fall Semester 2023", but is not a UH grade
  expect(list[0].own.hours).toBe(0);
  expect(list[2].own.gpa).toBeCloseTo(12 / 7);
  expect(list[3].overall.gpa).toBeCloseTo((3.33 * 4 + 12 + 0 + 12) / 15);
});

test('a professor is filled in only when UH has one on record for that semester', () => {
  const only = teacherOf(find('COSC 1437'), { 'COSC 1437': { 'Summer 2024': ['Ada Lane'] } });
  expect(only).toMatchObject({ name: 'Ada Lane', source: 'only' });
  const several = teacherOf(find('COSC 1336'), taught);
  expect(several.name).toBeUndefined();
  expect(several.options.length).toBeGreaterThan(1);
  expect(teacherOf(find('COSC 1336'), taught, { 'COSC 1336|Fall 2024': several.options[0] })).toMatchObject({ name: several.options[0], source: 'picked' });
  expect(teacherOf(find('ENGL 1301'), taught).options).toEqual([]); // not taken at UH
});

test('a grade is compared with the professor when we know who it was, and with the course when we do not', () => {
  const attempt = find('COSC 1336');
  expect(compare(attempt, { options: [] }, grades, professors)).toEqual({ mine: 4, usual: grades['COSC 1336'].gpa });
  const professor = professors['COSC 1336'][0];
  expect(compare(attempt, { name: professor.name, options: [] }, grades, professors)).toEqual({ mine: 4, usual: professor.gpa, with: professor.name });
  expect(compare(find('CHEM 1311'), { options: [] }, grades, professors)).toBeNull();
  expect(compare(find('ENGL 1301'), { options: [] }, grades, professors)).toBeNull();
});

test('what is still open, what is earned and how each subject goes', () => {
  expect(unfinished(attempts).map(a => a.code)).toEqual(['CHEM 1311']); // MATH 2413 passed the second time
  expect(earned(attempts)).toBe(3 + 3 + 4 + 4);
  expect(subjects(attempts).map(s => [s.subject, s.classes])).toEqual([['MATH', 2], ['COSC', 2]]);
});

test('the major is read from the transcript, and left open when it is not there', () => {
  expect(guessMajor(programs, majors)?.id).toBe('computer-science-bs');
  expect(guessMajor(['Plan: Mechanical Engineering Major'], majors)?.major).toBe('Mechanical Engineering');
  expect(guessMajor(['Program: Undeclared'], majors)).toBeUndefined();
  // the college has "Mathematics" in its name
  expect(guessMajor(['Plan: Biology BS Major', 'Applied Toward Natural Science & Mathematics Program', 'Program: Natural Sciences and Mathematics'], majors)?.id).toBe('biology-bs');
  expect(guessMajor(['Program: Natural Science & Mathematics'], majors)).toBeUndefined();
  expect(guessMajor(['Plan: Mathematics BS Major'], majors)?.id).toBe('mathematics-bs');
  // every major can be found by its own name
  for (const major of majors) expect(guessMajor([`Plan: ${major.major} ${major.degree} Major`], majors)).toMatchObject({ major: major.major, degree: major.degree });
  expect(degrees).toHaveLength(majors.length);
});

test('two columns on a page are read one after the other', () => {
  const column = (x: number, lines: string[]): Word[] => lines.flatMap((line, i) => {
    const [subject, ...rest] = line.split(' ');
    return [{ x, y: 700 - i * 14, text: subject }, { x: x + 30, y: 700 - i * 14, text: rest.join(' ') }];
  });
  const page = [
    ...column(40, ['Fall Semester 2024', 'COSC 1336 Programming 3.000 3.000 A', 'MATH 2413 Calculus I 4.000 4.000 B']),
    ...column(320, ['Spring Semester 2025', 'COSC 1437 Programming 4.000 4.000 C', 'MATH 2414 Calculus II 4.000 4.000 A'])
  ];
  const read = readTranscript(linesOf(page, 612).join('\n'), known).attempts;
  expect(read.map(a => [a.code, a.grade, a.term])).toEqual([
    ['COSC 1336', 'A', 'Fall 2024'], ['MATH 2413', 'B', 'Fall 2024'], ['COSC 1437', 'C', 'Spring 2025'], ['MATH 2414', 'A', 'Spring 2025']
  ]);
  expect(linesOf(column(40, ['COSC 1336 Programming 3.000']), 612)).toEqual(['COSC 1336 Programming 3.000']);
});
