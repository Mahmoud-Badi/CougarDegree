import { expect, test } from 'vitest';
import gradesJson from '../public/data/grades.json';
import professorsJson from '../public/data/professors.json';
import { levelOf, oneIn, struggled, sum, weigh, type GradesByCourse, type Professor } from './grades';

const grades = gradesJson as unknown as GradesByCourse;
const professors = professorsJson as unknown as Record<string, Professor[]>;

test('shares read as words', () => {
  expect(oneIn(.387)).toBe('About 2 in 5');
  expect(oneIn(.33)).toBe('About 1 in 3');
  expect(oneIn(.14)).toBe('About 1 in 7');
  expect(oneIn(.001)).toBe('Almost none');
});

test('levels and weights', () => {
  expect(levelOf(struggled(grades['CHEM 1311'].counts!))).toBe('high');
  expect(levelOf(struggled(grades['COSC 4351'].counts!))).toBe('low');
  expect(weigh(21, 'Fall')).toBe('heavy');
  expect(weigh(11, 'Summer')).toBe('heavy');
  expect(weigh(14, 'Spring')).toBe('light');
});

test('no group smaller than 20 grades is published', () => {
  for (const [code, { counts, gpa }] of Object.entries(grades)) {
    if (counts) expect([code, sum(counts.slice(0, 5)) >= 20, gpa! >= 0 && gpa! <= 4]).toEqual([code, true, true]);
  }
  for (const [code, people] of Object.entries(professors)) {
    for (const p of people) expect([code, p.name, sum(p.counts.slice(0, 5)) >= 20]).toEqual([code, p.name, true]);
    expect([code, new Set(people.map(p => p.name)).size]).toEqual([code, people.length]);
  }
});
