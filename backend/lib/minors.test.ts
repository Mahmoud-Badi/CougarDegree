import { expect, test } from 'vitest';
import coursesJson from '../public/data/courses.json';
import degreesJson from '../public/data/degrees.json';
import minorsJson from '../public/data/minors.json';
import { advancedCredits, coreProgress } from './checklist';
import { grades } from './data';
import { buildDegreeMap, withAdded } from './degreeMap';
import { choicesFor, closestMinors, fillRules, leftOf, passedOf, placeCourses, type Minor } from './minors';
import { termName } from './names';
import { addedIn, fromQuery } from './planState';
import { planRest, troubles } from './schedule';
import type { Courses, Degree } from './types';

const courses = coursesJson as unknown as Courses;
const degrees = degreesJson as unknown as Degree[];
const minors = minorsJson as Minor[];
const cs = degrees.find(d => d.id === 'computer-science-bs')!;
const map = buildDegreeMap(cs, courses);
const math = minors.find(m => m.id === 'mathematics')!;

test('every minor with rules can be filled from its own courses', () => {
  expect(minors.filter(m => !m.major)).toHaveLength(111);
  for (const minor of minors.filter(m => m.rules)) {
    expect([minor.id, minor.rules!.reduce((sum, r) => sum + r.credits, 0)]).toEqual([minor.id, minor.hours]);
    const all = minor.rules!.flatMap(rule => choicesFor(rule, courses, new Set()));
    const open = minor.rules!.filter(r => r.from.length === 0).reduce((sum, r) => sum + r.credits, 0);
    expect([minor.id, leftOf(fillRules(minor, all, [], courses))]).toEqual([minor.id, open]);
  }
});

test('a course counts once, and in the narrow part first', () => {
  const states = fillRules(math, ['MATH 4389', 'MATH 2413'], ['MATH 2414'], courses);
  expect(states[0].uses.map(u => u.code)).toEqual(['MATH 4389']);
  expect(states.flatMap(s => s.uses.map(u => u.code)).sort()).toEqual(['MATH 2413', 'MATH 2414', 'MATH 4389']);
  expect(passedOf(states)).toBe(7);
});

test('a CS student is close to a math minor and never offered their own major', () => {
  const planned = map.nodes.flatMap(node => node.codes);
  const close = closestMinors(minors, cs, [], planned, courses);
  expect(close.slice(0, 3).map(c => c.minor.id)).toContain('mathematics');
  expect(close.map(c => c.minor.id)).not.toContain('computer-science');
  expect(close.map(c => c.minor.id)).not.toContain('data-science');
});

test('minor courses go in open rows, and their prerequisites are kept', () => {
  const psychology = degrees.find(d => d.id === 'psychology-ba')!;
  const before = buildDegreeMap(psychology, courses);
  const { used, extra } = placeCourses(['ECON 2301', 'ECON 2302', 'ECON 3332', 'ECON 3334'], before, new Set(), {}, courses);
  expect(extra).toEqual([]);
  expect(Object.values(used).sort()).toEqual(['ECON 2301', 'ECON 2302', 'ECON 3332', 'ECON 3334']);
  const after = buildDegreeMap(psychology, courses, {}, {}, used);
  const plan = planRest(after, new Set(), { start: { season: 'Fall', year: 2027 }, limit: 18, summers: false });
  expect(troubles(after, new Set(), plan)).toEqual([]);
  const term = (code: string) => plan.findIndex(t => t.ids.some(id => used[id] === code));
  expect(term('ECON 3332')).toBeGreaterThan(term('ECON 2302'));
});

test('a course goes where it costs no extra credits', () => {
  const psychology = buildDegreeMap(degrees.find(d => d.id === 'psychology-ba')!, courses);
  const { used, choices, extra } = placeCourses(['MATH 1314'], psychology, new Set(), {}, courses);
  expect(extra).toEqual([]);
  expect(Object.entries(choices).map(([id, i]) => psychology.byId.get(id)!.item.options![i])).toEqual([['MATH 1314']]);
  expect(used).toEqual({});
  const social = placeCourses(['ANTH 2346'], map, new Set(), {}, courses);
  expect(Object.keys(social.used).map(id => map.byId.get(id)!.item.core)).toEqual(['80']);
});

test('a course on top of the degree that only runs in fall does not cost a semester', () => {
  const query = new URLSearchParams('p=vv340076&a=MATH4310_MATH4364&s=Spring2027&l=16');
  const degree = withAdded(cs, addedIn(query), courses);
  const state = fromQuery(buildDegreeMap(degree, courses), query, new Date(2026, 11, 26))!;
  const wider = buildDegreeMap(degree, courses, {}, grades);
  const done = new Set(state.done);
  const plan = planRest(wider, done, state);
  expect(troubles(wider, done, plan)).toEqual([]);
  expect(plan.find(term => term.ids.includes('+MATH 4310'))!.season).toBe('Fall');
  expect(termName(plan.at(-1)!)).toBe('Spring 2029'); // 69 credits need five semesters of 16
});

test('the core adds up to 42 credits, or 39 at least where a map is unclear', () => {
  const short = degrees.filter(d => !d.entry).flatMap(degree => {
    const m = buildDegreeMap(degree, courses);
    const areas = coreProgress(m, new Set(), courses);
    expect(new Set(areas.flatMap(a => a.rows)).size).toBe(areas.flatMap(a => a.rows).length);
    const total = areas.reduce((sum, a) => sum + a.credits, 0);
    expect([degree.id, total >= 39]).toEqual([degree.id, true]);
    return total === 42 ? [] : [degree.id];
  });
  expect(short.length).toBeLessThan(10);
});

test('advanced credits come from the course number or the row title', () => {
  const all = map.nodes.map(node => node.id);
  expect(advancedCredits(map, all, {})).toBeGreaterThanOrEqual(33);
  expect(advancedCredits(map, map.nodes.filter(n => n.term < 2).map(n => n.id), {})).toBe(0);
});
