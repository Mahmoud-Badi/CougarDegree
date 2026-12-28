import { expect, test } from 'vitest';
import { dropRoute, isCapstone, planRoute, routesFor, routeState, spentOn } from './capstone';
import { courses, degrees, majors, minors } from './data';
import { buildDegreeMap, withAdded } from './degreeMap';
import { fillRules, leftOf, placeCourses, readList, unfinished, withOwn } from './minors';
import { codesIn } from './passed';
import { emptyState, upgrade } from './planState';
import { guessMajor } from './report';
import { planRest, troubles } from './schedule';
import { canAdd, closestSeconds, secondState } from './second';
import { slotFor } from './slots';
import { readTranscript } from './transcript';

const degree = (id: string) => degrees.find(d => d.id === id)!;
const cs = degree('computer-science-bs');
const map = buildDegreeMap(cs, courses);
const state = emptyState(map, new Date(2026, 11, 28));
const allCodes = (m: typeof map, used = {}) => m.nodes.flatMap(node => codesIn(node, used));

test('every science or math capstone row is found, and no other college has one', () => {
  const having = degrees.filter(d => buildDegreeMap(d, courses).nodes.some(isCapstone));
  expect(having.length).toBeGreaterThan(15);
  expect(new Set(having.map(d => d.college))).toEqual(new Set(['Natural Sciences and Mathematics']));
  expect(map.nodes.filter(isCapstone).reduce((sum, node) => sum + node.credits, 0)).toBe(14);
});

test('each capstone of a CS student goes in capstone rows, once, and can be planned and taken out', () => {
  const routes = routesFor(cs, courses);
  expect(routes.map(route => route.id)).toEqual(['data', 'software', 'ubiquitous', 'games', 'research', 'thesis']);
  for (const route of routes) {
    expect(routeState(route, map, state)).toBeNull();
    const next = planRoute(route, map, state);
    const after = buildDegreeMap(withAdded(cs, next.added, courses), courses, next.choices, {}, next.used);
    expect([route.id, next.added]).toEqual([route.id, []]);
    expect(Object.keys(next.used).every(id => isCapstone(map.byId.get(id)!))).toBe(true);
    expect(routeState(route, after, next)).toBe('planned');
    const codes = allCodes(after, next.used);
    for (const code of route.codes) expect([code, codes.filter(other => other === code).length]).toEqual([code, 1]);
    const plan = planRest(after, new Set(), { ...state, limit: 18 });
    expect(plan.flatMap(term => term.ids)).toHaveLength(after.nodes.length);
    if (route.id !== 'thesis') expect([route.id, troubles(after, new Set(), plan)]).toEqual([route.id, []]);
    expect(dropRoute(route, after, next).used).toEqual({});
  }
});

test('a passed capstone course moves out of an elective, and one a required row used up is refused', () => {
  const [data, software] = routesFor(cs, courses);
  const elective = map.nodes.find(node => node.title === 'COSC Advanced Elective')!;
  const passed = { ...state, done: [elective.id], used: { [elective.id]: 'COSC 3337' } };
  expect(routeState(data, map, passed)).toBeNull();
  const next = planRoute(data, map, passed);
  expect(next.used[elective.id]).toBeUndefined();
  expect(next.done).toHaveLength(1);
  expect(next.used[next.done[0]]).toBe('COSC 3337');
  const row = map.nodes.find(node => node.item.options?.some(option => option[0] === 'COSC 4353'))!;
  const choices = { [row.id]: row.item.options!.findIndex(option => option[0] === 'COSC 4353') };
  const chosen = buildDegreeMap(cs, courses, choices);
  expect(spentOn(software, chosen, state)).toBeUndefined();
  expect(planRoute(software, chosen, { ...state, choices }).choices[row.id]).not.toBe(choices[row.id]);
  expect(spentOn(software, chosen, { ...state, done: [row.id] })).toBe('COSC 4353');
});

test('minor courses go in capstone rows, and those rows then list only what the minor still needs', () => {
  const physics = minors.find(m => m.id === 'physics')!;
  const codes = ['PHYS 2325', 'PHYS 2326', 'PHYS 3315'];
  const { used, extra } = placeCourses(codes, map, new Set(), {}, courses);
  expect(extra).toEqual([]);
  expect(Object.values(used).sort()).toEqual(codes);
  const [left] = unfinished([physics], [], [...codes, 'PHYS 2125', 'PHYS 2126'], courses);
  expect(left.rules!.map(rule => rule.title)).toEqual(['Advanced physics']);
  const row = map.nodes.find(isCapstone)!;
  expect(slotFor(row, courses, [left])!.codes.every(code => /^PHYS [34]/.test(code))).toBe(true);
  expect(slotFor(row, courses, [])!.wide).toBe(true); // nothing left to pick, so it is a free elective again
});

test('two minors are tracked on their own', () => {
  const both = ['mathematics', 'physics'].map(id => minors.find(m => m.id === id)!);
  const codes = allCodes(map);
  const open = unfinished(both, [], codes, courses).map(minor => minor.id);
  expect(open).toContain('physics');
  expect(leftOf(fillRules(both[0], [], codes, courses))).toBeLessThan(leftOf(fillRules(both[1], [], codes, courses)) + 1);
});

test('a pasted page gives its courses and hours', () => {
  const page = `Minor in Accounting\nCatalog 2026-2027. A minimum of 15 semester hours, 9 advanced hours.\nACCT 2301 - Principles of Financial Accounting Credit Hours: 3.0\nACCT 2302, 3366 or 3367\nCall 713-743-4600 before Fall 2027. ROOM 2301`;
  const list = readList(page, { has: code => code in courses });
  expect(list).toEqual({ hours: 15, codes: ['ACCT 2301', 'ACCT 2302', 'ACCT 3366', 'ACCT 3367'] });
  expect(readList('nothing here, 2301', { has: () => false }).codes).toEqual([]);
  const [minor] = withOwn(minors.filter(m => m.id === 'accounting'), { accounting: { hours: 15, codes: list.codes } });
  expect(leftOf(fillRules(minor, ['ACCT 2301'], [], courses))).toBe(12);
});

test('an old plan with one minor keeps it', () => {
  expect(upgrade({ done: [], minor: 'physics' })).toEqual({ done: [], minors: ['physics'] });
  expect(upgrade({ done: [], minor: null })).toEqual({ done: [] });
  expect(upgrade({ minors: ['physics', 'mathematics'] })).toEqual({ minors: ['physics', 'mathematics'] });
});

test('a second major asks only for its own courses, and taking them all finishes it', () => {
  for (const other of canAdd(degrees, cs)) {
    const second = buildDegreeMap(other, courses);
    const first = secondState(other, allCodes(map), courses, [], second);
    expect([other.id, first.left <= first.total]).toEqual([other.id, true]);
    const listed = [...first.required, ...first.choose, ...first.open.flatMap(group => group.rows)].reduce((sum, node) => sum + node.credits, 0);
    expect([other.id, listed]).toEqual([other.id, first.left]);
    const after = secondState(other, [...allCodes(map), ...first.required.flatMap(node => node.codes)], courses, [], second);
    // studios such as ARCH 5500 are on the map several times, and stay until each one is taken
    const again = (code: string) => first.required.filter(node => node.codes.includes(code)).length > 1;
    expect([other.id, after.required.filter(node => !node.codes.every(again)).map(node => node.codes.join())]).toEqual([other.id, []]);
  }
});

test('a math major on top of CS counts the shared math, and its picks fill its rows', () => {
  const math = degree('mathematics-bs');
  const first = secondState(math, allCodes(map), courses);
  expect(first.covered.flatMap(row => row.codes)).toEqual(expect.arrayContaining(['MATH 2413', 'MATH 2414']));
  expect(first.left).toBeLessThan(first.total);
  const group = first.open.find(one => one.codes)!;
  const pick = group.codes!.find(code => !allCodes(map).includes(code))!;
  expect(secondState(math, [...allCodes(map), pick], courses).left).toBeLessThan(first.left);
  const waiting = map.nodes.filter(node => !node.item.options).map(node => node.title);
  expect(secondState(math, allCodes(map), courses, waiting).left).toBeLessThan(first.left); // the science rows both majors have
  const start = performance.now();
  const near = closestSeconds(canAdd(degrees, cs), allCodes(map), courses, waiting);
  console.log(near.slice(0, 5).map(row => `${row.degree.id} ${row.left}/${row.total}`), Math.round(performance.now() - start), 'ms');
  expect(near.slice(0, 6).some(row => row.degree.major === 'Mathematics')).toBe(true);
});

test('a transcript can name two majors and two minors', () => {
  const read = readTranscript(`Program: NSM Undergraduate
Plan: Biology, BS Major
COSC 1336 Computer Science 3.000 3.000 A 12.000
Program: NSM Undergraduate
Plan: Computer Science, BS Major
Plan: Mathematics, BS Major
Plan: Minor in Physics Minor
Plan: Minor in Economics Minor
MATH 2413 Calculus I 4.000 4.000 A 16.000`, { has: () => true });
  expect(read.minors).toEqual(['Physics', 'Economics']);
  expect(read.plans.map(plan => guessMajor([plan], majors)?.id)).toEqual(['computer-science-bs', 'mathematics-bs']);
});
