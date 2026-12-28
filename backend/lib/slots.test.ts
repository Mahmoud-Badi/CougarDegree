import { describe, expect, it } from 'vitest';
import { courses, degrees, grades, minors, professors, taught } from './data';
import { buildDegreeMap, type Node } from './degreeMap';
import { sum } from './grades';
import { habitOf, notesOn, readyFor, repeats, slotFor, sortCourses } from './slots';

const nodes = degrees.flatMap(degree => buildDegreeMap(degree, courses, {}, grades).nodes);
const row = (title: string, credits = 3) => ({ title, credits, codes: [], item: { title, credits } }) as unknown as Node;
const codesFor = (title: string, credits?: number, ...rest: [minors?: Parameters<typeof slotFor>[2], major?: string]) => slotFor(row(title, credits), courses, ...rest)?.codes ?? null;

describe('slotFor', () => {
  it('gives a COSC elective only advanced COSC courses', () => {
    const codes = codesFor('COSC Advanced Elective')!;
    expect(codes).toContain('COSC 4337');
    expect(codes.every(code => /^COSC [34]/.test(code))).toBe(true);
  });

  it('gives a science row core science lectures, with a lab when the row has one', () => {
    const lectures = codesFor('Approved Natural Science Lecture')!;
    expect(lectures.every(code => courses[code].core?.includes('30'))).toBe(true);
    const labs = codesFor('Approved Natural Science Lecture and Lab', 4)!;
    expect(labs).toContain('GEOL 1303');
    expect(labs).not.toContain('PHYS 1304'); // it has no lab of its own
  });

  it('leaves physics out for physics majors, who need another science', () => {
    expect(codesFor('Approved Natural Science Lecture', 3, undefined, 'Physics')!.some(code => code.startsWith('PHYS'))).toBe(false);
  });

  it('reads levels', () => {
    expect(codesFor('MATH 43XX 4000-level Math Elective')!.every(code => /^MATH 43/.test(code))).toBe(true);
    expect(codesFor('MECE 437X Mechanical Engr Lab', 3)!.every(code => /^MECE 437/.test(code))).toBe(true);
    expect(codesFor('SOC course, 3000-4000 level')!.every(code => /^SOC [34]/.test(code))).toBe(true);
    expect(codesFor('PHIL course, 1000-3000 level')!.every(code => /^PHIL [123]/.test(code))).toBe(true);
    expect(codesFor('MUSA 12xx/13xx Applied Lessons (1/2 hr) OR (1 hr)', 2)!.every(code => /^MUSA 1[23]/.test(code))).toBe(true);
  });

  it('keeps the steps of a language apart', () => {
    expect(codesFor('Elementary Foreign Language I')).toContain('SPAN 1501');
    expect(codesFor('Elementary Foreign Language II')).not.toContain('SPAN 1501');
    expect(codesFor('Intermediate Foreign Language I')!.every(code => code.split(' ')[1] >= '2000')).toBe(true);
  });

  it('shows the courses of the picked minor, and nothing before one is picked', () => {
    const minor = minors.find(one => one.rules?.some(rule => rule.from.length > 5) && !one.major)!;
    expect(codesFor('Minor course')).toBeNull();
    expect(codesFor('Minor course', 3, [minor])!.length).toBeGreaterThan(0);
  });

  it('does not guess when the name says too little', () => {
    for (const title of ['CLASS Block course', 'Approved Elective', 'Technical Elective', 'Non-ARTH Historical Interest course', 'HDFS Reasoning List']) expect(codesFor(title), title).toBeNull();
  });

  it('only ever lists real courses, and at least two of them', () => {
    for (const node of nodes) {
      const slot = slotFor(node, courses);
      if (!slot) continue;
      expect(slot.codes.length, node.title).toBeGreaterThan(1);
      expect(slot.codes.every(code => code in courses), node.title).toBe(true);
    }
  });

  it('knows ensembles can be taken again', () => {
    expect(repeats(row('MUSI 11xx Large Ensemble'))).toBe(true);
    expect(repeats(row('COSC Advanced Elective'))).toBe(false);
  });
});

describe('readyFor', () => {
  it('names what is missing', () => {
    expect(readyFor('COSC 1437', courses, new Set())).toEqual({ state: 'needs', first: expect.arrayContaining(['COSC 1336']) });
    expect(readyFor('COSC 1437', courses, new Set(['COSC 1336', 'MATH 2413'])).state).toBe('ready');
  });
  it('does not send someone past calculus back to algebra', () => {
    expect(JSON.stringify(readyFor('CHEM 1311', courses, new Set(['MATH 2413'])))).not.toContain('MATH');
  });
  it('says so when the prerequisites are only text', () => {
    const code = Object.keys(courses).find(one => courses[one].prerequisites && !courses[one].needs)!;
    expect(readyFor(code, courses, new Set()).state).toBe('unknown');
  });
});

describe('sortCourses', () => {
  const codes = codesFor('COSC Advanced Elective')!;
  const have = new Set(['MATH 2413', 'COSC 1336', 'COSC 1437', 'COSC 2436']);
  const ready = (code: string) => readyFor(code, courses, have);
  it('puts the ones a student can take first', () => {
    const states = sortCourses(codes, 'easiest', courses, grades, ready).map(code => ready(code).state);
    expect(states).toEqual(states.toSorted((a, b) => ['ready', 'unknown', 'needs'].indexOf(a) - ['ready', 'unknown', 'needs'].indexOf(b)));
  });
  it('keeps every course in every order', () => {
    for (const sort of ['easiest', 'average', 'number'] as const) expect(sortCourses(codes, sort, courses, grades, ready).toSorted()).toEqual(codes.toSorted());
  });
  it('puts a spring class after the others in a fall semester', () => {
    const spring = codes.find(code => grades[code]?.only === 'Spring' && ready(code).state === 'ready')!;
    const at = (term: string) => sortCourses(codes, 'easiest', courses, grades, ready, { term }).indexOf(spring);
    expect(at('Fall 2027')).toBeGreaterThan(at('Spring 2028'));
  });
  it('starts a free elective with well attended classes', () => {
    const wide = codesFor('Free Elective')!;
    const first = sortCourses(wide, 'easiest', courses, grades, ready, { wide: true }).slice(0, 10);
    expect(first.every(code => sum(grades[code].counts!) >= 300)).toBe(true);
  });
});

describe('notesOn', () => {
  const course = { gpa: 2.5, counts: [100, 100, 100, 30, 40, 30] as [number, number, number, number, number, number] };
  it('says what is better first, then what is worse', () => {
    const notes = notesOn({ name: 'A', last: 'Spring 2023', gpa: 3.2, counts: [60, 30, 8, 1, 1, 0] }, course);
    expect(notes.map(note => note.good)).toEqual([true, true, false]);
    expect(notes.map(note => note.text).join()).toContain('Has not taught it since Spring 2023');
  });
  it('says nothing about someone close to the average', () => {
    expect(notesOn({ name: 'B', last: 'Spring 2026', gpa: 2.55, counts: [26, 25, 24, 8, 9, 8] }, course)).toEqual([]);
  });
  it('does not compare someone with only themselves', () => {
    expect(notesOn({ name: 'C', last: 'Spring 2026', ...course }, course)).toEqual([]);
  });
  it('warns when there are few students', () => {
    expect(notesOn({ name: 'D', last: 'Spring 2026', gpa: 2.5, counts: [6, 6, 6, 1, 2, 2] }, course).some(note => note.text.startsWith('Only 23 students'))).toBe(true);
  });
  it('never contradicts itself on real records', () => {
    for (const [code, list] of Object.entries(professors)) for (const professor of list) {
      const notes = notesOn(professor, grades[code]);
      expect(new Set(notes.map(note => note.text)).size).toBe(notes.length);
      expect(notes.length).toBeLessThanOrEqual(4);
    }
  });
});

describe('habitOf', () => {
  it('counts the semesters of one season', () => {
    expect(habitOf('Shou-Hsuan Huang', taught['COSC 3371'], 'Spring')).toBe('Taught it in 3 of the last 5 springs');
    expect(habitOf('Shou-Hsuan Huang', taught['COSC 3371'], 'Fall')).toBe('Not on record teaching it in fall');
    expect(habitOf('Shou-Hsuan Huang', taught['COSC 3371'], 'Summer')).toBeNull();
  });
});
