import { expect, test } from 'vitest';
import { makeBackup, readBackup, restore } from './backup';

function store(start: Record<string, string> = {}) {
  const map = new Map(Object.entries(start));
  return { get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null, getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value), map };
}
const majors = new Set(['biology-bs', 'art-ba']);
const plan = { done: ['0-1'], used: { '0-2': 'ARTH 1300' }, choices: { '1-1': 1 }, extra: [], minors: [], own: {}, second: null, added: [], ticked: ['advisor'], start: { season: 'Fall', year: 2027 }, limit: 15, summers: false, spread: false, moves: {} };
const record = { attempts: [{ code: 'BIOL 1306', credits: 3, grade: 'A', status: 'passed', transfer: false, term: 'Fall 2025' }], gpa: 4, hours: 3 };

test('a saved copy brings everything back on another device', () => {
  const old = store({ 'plan:biology-bs': JSON.stringify(plan), record: JSON.stringify(record), 'last-plan': 'biology-bs', theme: 'dark' });
  const file = JSON.stringify(makeBackup(old, new Date('2026-12-27')));
  expect(file).not.toContain('theme');
  const next = store();
  restore(next, readBackup(file, majors)!);
  expect(JSON.parse(next.map.get('plan:biology-bs')!)).toEqual(plan);
  expect(JSON.parse(next.map.get('record')!)).toEqual(record);
  expect(next.map.get('last-plan')).toBe('biology-bs');
});

test('other files are refused, and odd parts are left out', () => {
  for (const text of ['', 'hello', '[]', '{}', '{"app":"cougardegree","plans":{}}', '{"app":"other","plans":{"art-ba":{"done":[]}}}']) expect(readBackup(text, majors)).toBeNull();
  const odd = readBackup(JSON.stringify({ app: 'cougardegree', plans: { 'art-ba': { ...plan, limit: 'many', moves: 3, hack: 1 }, 'not-a-major': plan, 'biology-bs': 'x' }, record: { attempts: [{ code: 1 }] }, last: 'not-a-major' }), majors)!;
  expect(Object.keys(odd.plans)).toEqual(['art-ba']);
  expect(odd.plans['art-ba']).not.toHaveProperty('limit');
  expect(odd.plans['art-ba']).not.toHaveProperty('moves');
  expect(odd.plans['art-ba']).not.toHaveProperty('hack');
  expect(odd).toMatchObject({ last: 'art-ba', record: undefined });
});
