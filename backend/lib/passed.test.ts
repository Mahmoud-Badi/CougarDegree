import { expect, test } from 'vitest';
import { compareDegrees } from './compare';
import { courses, degrees } from './data';
import { buildDegreeMap, withAdded } from './degreeMap';
import { markPassed, matchCourses } from './passed';
import { addedIn, emptyState, fromQuery, startTerms, toQuery, upcomingTerm } from './planState';

const degree = (id: string) => degrees.find(d => d.id === id)!;
const cs = buildDegreeMap(degree('computer-science-bs'), courses);
const titleOf = (id: string) => cs.byId.get(id)!.title;

test('a course fills the row that names it, then its core area, then an elective', () => {
  const { rows, extra } = matchCourses(cs, courses, ['COSC 1336', 'HIST 1301', 'COSC 4337', 'ACCT 2301', 'KIN 1101']);
  const filled = Object.fromEntries(Object.entries(rows).map(([id, codes]) => [codes[0], titleOf(id)]));
  expect(filled).toEqual({ 'COSC 1336': 'Computer Science and Programming', 'HIST 1301': 'American History', 'COSC 4337': 'COSC Advanced Elective', 'ACCT 2301': 'Capstone or Free Elective' });
  expect(extra).toEqual(['KIN 1101']); // one credit cannot fill a three credit row
});

test('picks the option that was taken', () => {
  const { rows, choices } = matchCourses(cs, courses, ['MATH 3321']);
  const [id] = Object.keys(rows);
  expect(cs.byId.get(id)!.item.options![choices[id]]).toEqual(['MATH 3321']);
});

test('reading a transcript twice, or after marking rows by hand, counts nothing twice', () => {
  const codes = ['COSC 1336', 'HIST 1301', 'ACCT 2301', 'PHYS 2325'];
  const first = markPassed(cs, courses, codes, new Set(), {});
  expect(first.rows).toHaveLength(4);
  expect(first.rows.map(titleOf)).toContain('Approved Natural Science Lecture');
  expect(markPassed(cs, courses, codes, new Set(first.rows), first.used)).toMatchObject({ rows: [], used: {}, extra: [] });

  // the first two semesters tapped by hand, without saying which history course
  const done = new Set(cs.nodes.filter(node => node.term < 2).map(node => node.id));
  const again = markPassed(cs, courses, ['COSC 1336', 'HIST 1301'], done, {});
  expect(again.rows).toEqual([]);
  expect(Object.entries(again.used).map(([id, code]) => [titleOf(id), code])).toEqual([['American History', 'HIST 1301']]);
});

test('passing a planned course passes the row it was planned in', () => {
  const elective = cs.nodes.find(node => node.title === 'Capstone or Free Elective')!;
  const { rows, extra } = markPassed(cs, courses, ['MATH 4310'], new Set(), { [elective.id]: 'MATH 4310' });
  expect(rows).toEqual([elective.id]);
  expect(extra).toEqual([]);
});

test('either-or rows never plan the same course twice', () => {
  const map = buildDegreeMap(degree('accounting-bba'), courses);
  const codes = map.nodes.flatMap(node => node.codes);
  expect(codes.filter(code => code.startsWith('ACCT 336')).sort()).toEqual(['ACCT 3366', 'ACCT 3367', 'ACCT 3368']);
  const { rows, extra } = matchCourses(map, courses, ['ACCT 3367', 'ACCT 3368']);
  expect(Object.values(rows).flat().sort()).toEqual(['ACCT 3367', 'ACCT 3368']);
  expect(extra).toEqual([]);
});

test('the same courses count most toward the same degree', () => {
  const codes = degree('accounting-bba').terms.flatMap(t => t.items.flatMap(i => i.options?.[0] ?? []));
  const [first] = compareDegrees(degrees, courses, codes);
  expect(first.degree.id).toBe('accounting-bba');
  for (const { counted, left } of compareDegrees(degrees, courses, codes, ['40'])) {
    expect(counted).toBeGreaterThanOrEqual(0);
    expect(left).toBeGreaterThanOrEqual(0);
  }
});

test('a link brings back the same plan', () => {
  const today = new Date(2026, 11, 26);
  const state = {
    ...emptyState(cs, today), done: cs.nodes.filter((_, i) => i % 3 === 0).map(n => n.id),
    used: { [cs.nodes[3].id]: 'HIST 1301' }, limit: 18, summers: true, start: { season: 'Fall' as const, year: 2027 }, extra: ['ACCT 2301'],
    spread: true, moves: { [cs.nodes[4].id]: 'Spring 2028' }
  };
  expect(fromQuery(cs, new URLSearchParams(toQuery(cs, state)), today)).toEqual(state);
  // courses on top of the degree are rows of their own, and the link carries them and the minor
  const added = ['MATH 4310', 'MATH 4364'];
  const wider = buildDegreeMap(withAdded(degree('computer-science-bs'), added, courses), courses);
  const more = { ...state, minors: ['mathematics', 'accounting'], own: { accounting: { hours: 15, codes: ['ACCT 2301', 'ACCT 3366'] } }, second: 'mathematics-bs', added, done: [...state.done, '+MATH 4310'] };
  const link = new URLSearchParams(toQuery(wider, more));
  expect(addedIn(link)).toEqual(added);
  expect(fromQuery(wider, link, today)).toEqual(more);
  expect(fromQuery(cs, new URLSearchParams('p=!!'), today)).toBeNull();
  expect(fromQuery(cs, new URLSearchParams('p=zzz&l=900&s=Never'), today)).toBeNull();
});

test('the next semester depends on the date', () => {
  expect(upcomingTerm(new Date(2026, 11, 26))).toEqual({ season: 'Spring', year: 2027 });
  expect(upcomingTerm(new Date(2027, 0, 10))).toEqual({ season: 'Spring', year: 2027 });
  expect(upcomingTerm(new Date(2027, 3, 1))).toEqual({ season: 'Fall', year: 2027 });
  expect(startTerms(new Date(2026, 11, 26), 3)).toEqual([
    { season: 'Spring', year: 2027 }, { season: 'Summer', year: 2027 }, { season: 'Fall', year: 2027 }]);
});
