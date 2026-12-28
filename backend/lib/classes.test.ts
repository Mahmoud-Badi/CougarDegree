import { describe, expect, it } from 'vitest';
import { buildWeeks, bundlesOf, clashes, NO_WISHES, overlap, pickedIn, seatsUrl, suits, timeText, type ClassInfo, type Wanted } from './classes';
import { classes as file, professors } from './data';
import type { Professor } from './grades';

let number = 10000;
const one = (days: string, from: number, to: number, more: Partial<ClassInfo> = {}): ClassInfo =>
  ({ n: String(number++), kind: 'LEC', how: 'person', open: 5, seats: 30, when: [days, from * 60, to * 60], ...more });
const teacher = (name: string, gpa: number): Professor => ({ name, gpa, last: 'Fall 2025', counts: [50, 0, 0, 0, 0, 0] }) as unknown as Professor;
const want = (code: string, classes: ClassInfo[], more: Partial<Wanted> = {}): Wanted => ({ code, credits: 3, classes, ...more });
const numbers = (week: { picks: Record<string, ClassInfo[]> }) => Object.values(week.picks).flat().map(info => info.n);

describe('overlap', () => {
  it('needs the same day and the same time', () => {
    expect(overlap(one('02', 10, 11), one('24', 10.5, 12))).toBe(true);
    expect(overlap(one('02', 10, 11), one('13', 10, 11))).toBe(false);
    expect(overlap(one('02', 10, 11), one('02', 11, 12))).toBe(false);
  });
  it('lets two half semesters share a time', () => {
    const first = one('02', 10, 11, { dates: ['2027-01-19', '2027-03-12'] });
    expect(overlap(first, one('02', 10, 11, { dates: ['2027-03-22', '2027-05-11'] }))).toBe(false);
    expect(overlap(first, one('02', 10, 11))).toBe(true);
  });
  it('ignores classes without a set time', () => {
    expect(overlap(one('02', 10, 11), { ...one('02', 10, 11), when: undefined })).toBe(false);
  });
});

describe('bundlesOf', () => {
  it('puts a lab with the lecture of the same professor', () => {
    const bundles = bundlesOf([one('02', 9, 10, { who: 'A B' }), one('02', 11, 12, { who: 'C D' }), one('4', 9, 10, { kind: 'LAB', who: 'A B' }), one('4', 11, 12, { kind: 'LAB', who: 'C D' })]);
    expect(bundles.map(bundle => bundle.map(info => info.who).join())).toEqual(['A B,A B', 'C D,C D']);
  });
  it('offers every lab that fits when the professors differ', () => {
    const lecture = one('02', 9, 10, { who: 'A B' });
    const labs = [one('0', 9, 11, { kind: 'LAB', who: 'E F' }), one('4', 9, 11, { kind: 'LAB', who: 'G H' })];
    expect(bundlesOf([labs[0], lecture, labs[1]])).toEqual([[lecture, labs[1]]]);
  });
  it('does not mix sessions', () => {
    const early = { dates: ['2027-06-07', '2027-07-08'] as [string, string] };
    expect(bundlesOf([one('02', 9, 10), one('4', 9, 10, { kind: 'LAB', ...early })])).toEqual([]);
  });
});

describe('suits', () => {
  it('keeps to times, days off, online and seats', () => {
    expect(suits(one('02', 9, 10), { ...NO_WISHES, from: 600 })).toBe(false);
    expect(suits(one('02', 16, 18), { ...NO_WISHES, to: 1020 })).toBe(false);
    expect(suits(one('04', 11, 12), { ...NO_WISHES, free: '4' })).toBe(false);
    expect(suits(one('04', 11, 12, { how: 'live' }), { ...NO_WISHES, online: 'no' })).toBe(false);
    expect(suits(one('04', 11, 12), { ...NO_WISHES, online: 'only' })).toBe(false);
    expect(suits(one('04', 11, 12, { open: 0 }), NO_WISHES)).toBe(false);
    expect(suits(one('04', 11, 12, { open: 0 }), { ...NO_WISHES, full: true })).toBe(true);
  });
});

describe('buildWeeks', () => {
  it('takes the professor with the best grades when that fits', () => {
    const good = one('02', 10, 11, { who: 'Good One' });
    const { weeks } = buildWeeks([want('A 1000', [one('13', 9, 10, { who: 'Bad One' }), good], { professors: [teacher('Good One', 3.6), teacher('Bad One', 2.1)] })], NO_WISHES);
    expect(weeks[0].picks['A 1000']).toEqual([good]);
    expect(weeks).toHaveLength(2);
  });
  it('gives up a better professor when the week would not work otherwise', () => {
    const only = one('02', 10, 11);
    const late = one('02', 14, 15, { who: 'Bad One' });
    const { weeks, stuck } = buildWeeks([want('A 1000', [one('02', 10, 11, { who: 'Good One' }), late], { professors: [teacher('Good One', 3.9), teacher('Bad One', 2)] }), want('B 1000', [only])], NO_WISHES);
    expect(numbers(weeks[0]).toSorted()).toEqual([only.n, late.n].toSorted());
    expect(stuck).toEqual([]);
  });
  it('wants the professor the student picked', () => {
    const picked = one('13', 9, 10, { who: 'Bad One' });
    const { weeks } = buildWeeks([want('A 1000', [picked, one('02', 9, 10, { who: 'Good One' })], { professor: 'Bad One', professors: [teacher('Good One', 4), teacher('Bad One', 2)] })], NO_WISHES);
    expect(numbers(weeks[0])).toEqual([picked.n]);
  });
  it('keeps a class the student chose, even a full one', () => {
    const full = one('02', 8, 9, { open: 0 });
    const { weeks } = buildWeeks([want('A 1000', [one('13', 9, 10), full], { keep: [full.n] })], { ...NO_WISHES, from: 600 });
    expect(numbers(weeks[0])).toEqual([full.n]);
  });
  it('says which courses it left out, and why', () => {
    const { weeks, stuck } = buildWeeks([want('A 1000', [one('02', 10, 11)]), want('B 1000', [one('02', 10, 11), one('02', 10.5, 12)]), want('C 1000', [one('13', 8, 9)]), want('D 1000', []), want('E 1000', [one('13', 10, 11, { open: 0 })])], { ...NO_WISHES, from: 540 });
    expect(stuck).toEqual([{ code: 'C 1000', why: 'wishes' }, { code: 'D 1000', why: 'none' }, { code: 'E 1000', why: 'full' }, { code: 'A 1000', why: 'overlap' }]);
    expect(Object.keys(weeks[0].picks)).toEqual(['B 1000']);
  });
  it('leaves out as few as it can, and not one that fits', () => {
    const { weeks, stuck } = buildWeeks([want('FITS 1000', [one('13', 14, 16)]), want('A 1000', [one('1', 13, 14)]), want('B 1000', [one('13', 13, 14)], { credits: 4 })], NO_WISHES);
    expect(stuck).toEqual([{ code: 'A 1000', why: 'overlap' }]);
    expect(Object.keys(weeks[0].picks).toSorted()).toEqual(['B 1000', 'FITS 1000']);
  });
  it('would rather drop another course than one the student chose', () => {
    const mine = one('02', 9, 10);
    const { stuck } = buildWeeks([want('A 1000', [mine], { keep: [mine.n], credits: 1 }), want('B 1000', [one('02', 9, 10)], { credits: 4 })], NO_WISHES);
    expect(stuck).toEqual([{ code: 'B 1000', why: 'overlap' }]);
  });
});

describe('UH’s class list', () => {
  const terms = Object.entries(file.terms);
  const all = terms.flatMap(([term, { courses }]) => Object.entries(courses).flatMap(([code, list]) => list.map(info => ({ term, code, info }))));

  it('has a number once per semester, sensible times and no more free seats than seats', () => {
    for (const [term] of terms) {
      const own = all.filter(row => row.term === term).map(row => row.info.n);
      expect(new Set(own).size).toBe(own.length);
    }
    for (const { info } of all) {
      expect(info.n).toMatch(/^\d{5}$/);
      expect(info.open).toBeGreaterThanOrEqual(0);
      expect(info.open).toBeLessThanOrEqual(info.seats);
      if (info.when) {
        expect(info.when[0]).toMatch(/^[0-6]+$/);
        expect(info.when[1]).toBeGreaterThanOrEqual(6 * 60);
        expect(info.when[2]).toBeGreaterThan(info.when[1]);
      }
      expect(timeText(info)).not.toMatch(/NaN|undefined/);
    }
  });

  it('says when every summer class runs, since the sessions differ', () => {
    const summer = all.filter(row => row.term.startsWith('Summer'));
    expect(summer.length).toBeGreaterThan(0);
    expect(summer.every(row => row.info.dates && row.info.dates[0] < row.info.dates[1])).toBe(true);
  });

  it('never builds a week with two classes at once or against the wishes', () => {
    const spring = Object.entries(file.terms['Spring 2027'].courses);
    const wishes = { ...NO_WISHES, from: 540, to: 1050, free: '4' };
    for (let i = 0; i + 5 <= spring.length; i += 7) {
      const wanted = spring.filter((_, k) => (k - i) % 41 === 0 && k >= i).slice(0, 5).map(([code, classes]) => want(code, classes, { professors: professors[code] }));
      const { weeks, stuck } = buildWeeks(wanted, wishes);
      for (const { picks } of weeks) {
        expect(clashes(picks)).toEqual([]);
        expect(Object.keys(picks).length + stuck.length).toBe(wanted.length);
        for (const info of Object.values(picks).flat()) expect(suits(info, wishes)).toBe(true);
      }
    }
  });
});

describe('what is saved', () => {
  it('drops a class of another semester or one UH took away', () => {
    const info = one('02', 9, 10);
    const list = { 'A 1000': [info] };
    expect(pickedIn({ 'A 1000': ['Spring 2027', info.n] }, 'Spring 2027', ['A 1000'], list)).toEqual({ 'A 1000': [info] });
    expect(pickedIn({ 'A 1000': ['Fall 2027', info.n] }, 'Spring 2027', ['A 1000'], list)).toEqual({});
    expect(pickedIn({ 'A 1000': ['Spring 2027', '99999'] }, 'Spring 2027', ['A 1000'], list)).toEqual({});
  });
  it('links to the right course on UH’s list', () => {
    expect(seatsUrl('COSC 3320', 'Spring 2027')).toBe('https://classbrowser.uh.edu/?session=2310%3A1&career=UGRD&subject=COSC&catalog_nbr=3320');
  });
});
