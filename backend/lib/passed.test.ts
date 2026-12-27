import { expect, test } from 'vitest';
import { compareDegrees } from './compare';
import { courses, degrees } from './data';
import { buildDegreeMap } from './degreeMap';
import { codesIn, matchCourses } from './passed';
import { emptyState, fromQuery, startTerms, toQuery, upcomingTerm } from './planState';

const known = new Set(Object.keys(courses));
const degree = (id: string) => degrees.find(d => d.id === id)!;
const cs = buildDegreeMap(degree('computer-science-bs'), courses);
const titleOf = (id: string) => cs.byId.get(id)!.title;

test('reads course codes out of a transcript', () => {
  const text = 'FALL 2025\nCOSC 1336 Computer Science & Prog  A  3.000\nengl-1301 First Year Writing B+\nROOM 1234 HIST1301 COSC 1336';
  expect(codesIn(text, { has: code => code !== 'ROOM 1234' })).toEqual(['COSC 1336', 'ENGL 1301', 'HIST 1301']);
});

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
