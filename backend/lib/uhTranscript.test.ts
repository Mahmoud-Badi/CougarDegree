import { expect, test } from 'vitest';
import { courses, degrees, majors, minors } from './data';
import { coreProgress } from './checklist';
import { buildDegreeMap } from './degreeMap';
import { minorNamed } from './minors';
import { matchCourses, markPassed, timesAgain } from './passed';
import { clearPassed, emptyState, startAfter } from './planState';
import { mismatch, recordOf } from './record';
import { dropsOf, guessMajor, sameProfessor, semesters, teacherOf } from './report';
import { lowGrades, readTranscript, settle } from './transcript';

const known = new Set(Object.keys(courses));

// The layout of UH's real unofficial transcript, with a made-up student, grades and names
const text = `
Page 1 of 2
Unofficial Transcript
Name: Sam Example
Request Reason: Web Transcript Request
Test Credits
Test Credits Applied Toward TECH Undergraduate Program
International Baccaulareate IB English 05/01/2023 5.00
Transferred to Term FA 2023 as
ENGL 1301 First Year Writing I 3.000 S
Repeated: Credit Excluded
Transferred to Term FA 2023 as
HIST ELEC History Elec 3.000 S
Beginning of Undergraduate Record
FA 2023
Program: Expl Studies Undergraduate
Plan: Exploratory Studies, DEG UN Preparation
Course Description Attempted Earned Grade Points
CORE 1101 College Success 1.000 1.000 A 4.000
Instructor: Ada Q Lane
Boris T Field
COSC 1336 Computer Science & Program 3.000 3.000 B 9.000
Course Attributes: (90) Core-Math/Reasoning, Component Area Option
Instructor: Grace Mary O'neil
ENGL 1301 First Year Writing I 3.000 3.000 A- 11.010
Course Attributes: (10) Core-Communication
Instructor: Staff
Repeated: Earned Credit
MATH 2305 Discrete Mathematics 3.000 0.000 D 3.000
Instructor: Ivan Petrov
Repeated: Credit Excluded
Attempted Earned GPA Units Points
Term GPA 2.701 Term Totals 10.000 7.000 10.000 27.010
Good Academic Standing
SP 2024
Program: NSM Undergraduate
Plan: Computer Science, BS Major
Plan: Minor in Business Administration Minor
Page 2 of 2
Unofficial Transcript
Name: Sam Example
Course Description Attempted Earned Grade Points
GEOL 1303 Physical Geology 3.000 3.000 B 9.000
Course Attributes: (30) Core-Life & Physical Sciences
Instructor: Ada Q Lane
GEOL 1103 Physical Geology Lab 1.000 1.000 A 4.000
Instructor: Ada Q Lane
MATH 2305 Discrete Mathematics 3.000 3.000 C 6.000
Instructor: Ivan Petrov
Repeated: Earned Credit
MECE 3363 Heat Transfer 3.000 3.000 B 9.000
PHYS 1101 College Physics I (lab) 1.000 0.000 W 0.000
PHYS 1301 College Physics I (lecture) 3.000 0.000 W 0.000
Term GPA 2.800 Term Totals 14.000 10.000 10.000 28.000
FA 2024
Program: NSM Undergraduate
Plan: Computer Science, BS Major
Plan: Minor in Mathematics Minor
COSC 3360 Operating Systems 3.000 0.000 In Progress 0.000
Instructor: Grace Mary O'neil
Undergraduate Career Totals
Cum GPA: 2.751 Cum Totals 27.000 17.000 20.000 55.010
Milestones
Texas State Mandated Core
Status: Completed
TEC 51.907 Undergraduate Course Drop 1
End of Unofficial Transcript`;
const read = readTranscript(text, known);
const { attempts } = read;
const find = (code: string, term?: string) => attempts.find(a => a.code === code && a.term === term)!;

test('every class is read under its short semester name, also the ones that are not in the catalog data', () => {
  expect(semesters(attempts).map(s => [s.term, s.attempts.map(a => a.code)])).toEqual([
    [undefined, ['ENGL 1301', 'HIST ELEC']],
    ['Fall 2023', ['CORE 1101', 'COSC 1336', 'ENGL 1301', 'MATH 2305']],
    ['Spring 2024', ['GEOL 1303', 'GEOL 1103', 'MATH 2305', 'MECE 3363', 'PHYS 1101', 'PHYS 1301']],
    ['Fall 2024', ['COSC 3360']]
  ]);
  expect(find('CORE 1101', 'Fall 2023')).toMatchObject({ title: 'College Success', grade: 'A', credits: 1 });
  expect(find('HIST ELEC')).toMatchObject({ title: 'History Elec', grade: 'S', credits: 3, transfer: true });
  expect(find('COSC 3360', 'Fall 2024').status).toBe('taking');
  expect(find('MECE 3363', 'Spring 2024').transfer).toBe(false); // "Heat Transfer" is a course
  expect(find('PHYS 1301', 'Spring 2024').transfer).toBe(false);
});

test('instructors, core areas, repeats, minor and milestones are read', () => {
  expect(find('CORE 1101', 'Fall 2023').instructors).toEqual(['Ada Q Lane', 'Boris T Field']);
  expect(find('ENGL 1301', 'Fall 2023').instructors).toBeUndefined(); // "Staff"
  expect(find('MATH 2305', 'Fall 2023').instructors).toEqual(['Ivan Petrov']); // the totals below are not names
  expect(find('GEOL 1303', 'Spring 2024').core).toEqual(['30']);
  expect(find('MATH 2305', 'Fall 2023').repeated).toBe(true);
  expect(find('MATH 2305', 'Spring 2024').repeated).toBeUndefined();
  expect(lowGrades(attempts)).toEqual([]); // the D was repeated with a C
  expect(read).toMatchObject({ gpa: 2.751, hours: 20, coreDone: true, drops: 1, minors: ['Mathematics'], plans: ['Plan: Computer Science, BS Major'] });
  expect(guessMajor(read.programs, majors)?.id).toBe('computer-science-bs'); // not the minor
  expect(minorNamed(minors, read.minors[0])?.id).toBe('mathematics');
  expect(JSON.stringify(recordOf(read))).not.toContain('Sam');
});

test('the reading is checked against the printed credits, so one small missing class is noticed', () => {
  const record = recordOf(read);
  expect(mismatch(record)).toBeNull();
  expect(mismatch({ ...record, attempts: attempts.filter(a => a.code !== 'CORE 1101') })).toMatchObject({ printedHours: 20, countedHours: 19 });
});

test('a lecture and its lab dropped together are one drop', () => {
  expect(dropsOf(attempts)).toBe(1);
  expect(dropsOf(attempts, 1)).toBe(1);
  expect(dropsOf(attempts, 6)).toBe(1); // more than the W grades can explain
});

test('printed names find the professor in the grade records', () => {
  expect(sameProfessor("Grace Mary O'neil", "Grace O'Neil")).toBe(true);
  expect(sameProfessor('Kenneth Wayne Abbott', 'Kenneth Abbott Jr')).toBe(true);
  expect(sameProfessor('Ada Q Lane', 'Adam Lane')).toBe(false);
  expect(sameProfessor('Ada Q Lane', 'Ada Field')).toBe(false);
  const taught = { 'COSC 1336': { 'Fall 2023': ["Grace O'Neil", 'Ada Lane'] } };
  expect(teacherOf(find('COSC 1336', 'Fall 2023'), taught)).toMatchObject({ name: "Grace O'Neil", source: 'printed' });
  expect(teacherOf(find('CORE 1101', 'Fall 2023'), taught).name).toBe('Ada Q Lane, Boris T Field');
});

const map = buildDegreeMap(degrees.find(d => d.id === 'computer-science-bs')!, courses);

test('a science lecture and its lab fill the row for both', () => {
  const { rows, extra } = matchCourses(map, courses, ['GEOL 1303', 'GEOL 1103']);
  const [id, codes] = Object.entries(rows)[0];
  expect(map.byId.get(id)!.title).toBe('Approved Natural Science Lecture and Lab');
  expect([codes, extra]).toEqual([['GEOL 1303', 'GEOL 1103'], []]);
  // read again, the lab is not left over
  const again = markPassed(map, courses, ['GEOL 1303', 'GEOL 1103'], new Set([id]), { [id]: 'GEOL 1303' });
  expect([again.rows, again.extra]).toEqual([[], []]);
});

test('passed science rows count for the core before open ones', () => {
  const rows = map.nodes.filter(node => /natural science/i.test(node.title));
  const labs = rows.filter(node => /lab/i.test(node.title)).map(node => node.id);
  expect(coreProgress(map, new Set(labs), courses).find(area => area.area === '30')).toMatchObject({ credits: 6, passed: 6 });
});

test('the plan starts after the classes that are in progress', () => {
  const now = { start: { season: 'Spring', year: 2027 } as const, summers: false };
  expect(startAfter(['Spring 2027'], now)).toEqual({ season: 'Fall', year: 2027 });
  expect(startAfter(['Spring 2027'], { ...now, summers: true })).toEqual({ season: 'Summer', year: 2027 });
  expect(startAfter(['Fall 2026', 'Fall 2027'], now)).toEqual({ season: 'Spring', year: 2028 });
  expect(startAfter(['Fall 2026'], now)).toEqual(now.start);
  expect(startAfter([undefined], now)).toEqual(now.start);
});

test('reading a new transcript places everything again and keeps what it does not mention', () => {
  const { passed } = settle(attempts);
  const first = markPassed(map, courses, [...passed, 'PSYC 2301'], new Set(), {});
  const state = { ...emptyState(map, new Date(2026, 11, 1)), done: first.rows, used: first.used, extra: ['GEOL 1103', 'ARTH 1300'] };
  const cleared = clearPassed(map, state, new Set(attempts.map(a => a.code)));
  expect(cleared.state).toMatchObject({ done: [], used: {}, extra: [] });
  expect(cleared.others.sort()).toEqual(['ARTH 1300', 'PSYC 2301']);
});

test('transfer credit counts as the UH course, not as the one from the other school', () => {
  const { attempts } = readTranscript(`
Transfer Credits
Transfer Credit from Houston Community College
Applied Toward NSM Undergraduate Program
ENGL 1301 Composition I 3.000 A
Transferred to Term FA 2024 as
ENGL 1301 First Year Writing I 3.000 T
BIOL 1406 Biology for Science Majors I 4.000 B
Transferred to Term FA 2024 as
BIOL 1306 Biology for Science Majors I 3.000 T
SPCH 1311 Intro to Speech 3.000 B
Transferred to Term FA 2024 as
COMM ELEC Communication Elec 3.000 T
Beginning of Undergraduate Record
FA 2024
Plan: Computer Science, BS Major
COSC 1336 Computer Science & Program 3.000 3.000 B 9.000
MATH 2413 Calculus I 4.000 4.000 A 16.000`, known);
  expect(attempts.map(a => [a.code, a.credits, a.transfer, a.term])).toEqual([
    ['ENGL 1301', 3, true, undefined], ['BIOL 1306', 3, true, undefined], ['COMM ELEC', 3, true, undefined],
    ['COSC 1336', 3, false, 'Fall 2024'], ['MATH 2413', 4, false, 'Fall 2024']
  ]);
  expect(recordOf({ attempts, programs: [], minors: [], plans: [] })).toMatchObject({ gpa: 3.571, hours: 7 }); // no transfer grades in it
});

test('a year in a title is not a course, and a repeat for a better grade counts once', () => {
  const { attempts } = readTranscript('FA 2023\nHIST 2312 Western Civilization from 1450 3.000 3.000 B 9.000\nInstructor: Ada Lane', known);
  expect(attempts).toEqual([expect.objectContaining({ code: 'HIST 2312', grade: 'B', credits: 3, instructors: ['Ada Lane'] })]);

  const music = buildDegreeMap(degrees.find(d => d.id === 'percussion-performance-bm')!, courses);
  const taken = (grade: string) => ({ code: 'MUSI 4120', credits: 1, grade, status: 'passed' as const, transfer: false });
  expect(timesAgain(music, [taken('A'), taken('A'), taken('A')])).toEqual(['MUSI 4120', 'MUSI 4120']);
  expect(timesAgain(music, [{ ...taken('D'), repeated: true }, taken('A')])).toEqual([]);
  expect(timesAgain(map, [taken('A'), taken('A')])).toEqual([]); // not on this map at all
});
