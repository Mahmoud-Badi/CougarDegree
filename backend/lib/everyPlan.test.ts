import { expect, test } from 'vitest';
import { courses, degrees, majors } from './data';
import { buildDegreeMap, creditsNeeded } from './degreeMap';
import { markPassed, timesAgain } from './passed';
import { mismatch, recordOf } from './record';
import { guessMajor } from './report';
import { readTranscript, settle } from './transcript';

const known = new Set(Object.keys(courses));
const GRADES = [['A', 4], ['A-', 3.67], ['B+', 3.33], ['B', 3], ['C', 2]] as const;

// One made-up student for each plan, who took every named course on it, in the layout of UH's transcript
test.each(degrees.map(degree => [degree.id, degree] as const))('%s: a finished transcript is read and fills the map', (_, degree) => {
  const map = buildDegreeMap(degree, courses);
  const major = majors.find(m => m.id === degree.id)!;
  const lines = ['Beginning of Undergraduate Record'];
  let rows = 0, hours = 0, points = 0;
  degree.terms.forEach((_, t) => {
    lines.push(`${t % 2 ? 'SP' : 'FA'} ${2022 + Math.ceil(t / 2)}`, `Plan: ${major.major}, ${major.degree.replaceAll('.', '')} Major`);
    for (const code of map.nodes.filter(node => node.term === t).flatMap(node => node.codes)) {
      const credits = Number(code.split(' ')[1][1]);
      const [grade, worth] = GRADES[rows++ % GRADES.length];
      hours += credits;
      points += credits * worth;
      lines.push(`${code} ${courses[code]?.title.slice(0, 30) ?? 'Course'} ${credits}.000 ${credits}.000 ${grade} ${(credits * worth).toFixed(3)}`, 'Instructor: Ada Q Lane');
    }
  });
  lines.push(`Cum GPA: ${(points / hours).toFixed(3)} Cum Totals ${hours}.000 ${hours}.000 ${hours}.000 ${points.toFixed(3)}`);

  const read = readTranscript(lines.join('\n'), known);
  expect(read.attempts).toHaveLength(rows);
  expect(read.attempts.every(a => a.instructors?.join() === 'Ada Q Lane')).toBe(true);
  expect(mismatch(recordOf(read))).toBeNull();
  expect(guessMajor(read.programs, majors)).toMatchObject({ major: major.major, degree: major.degree });

  const marked = markPassed(map, courses, [...settle(read.attempts).passed, ...timesAgain(map, read.attempts)], new Set(), {});
  expect(map.nodes.filter(node => node.codes.length > 0 && !marked.rows.includes(node.id)).map(node => node.codes)).toEqual([]);
  expect(marked.extra).toEqual([]);
});

test('a plan is never finished before the credits UH asks for', () => {
  for (const degree of degrees) expect(creditsNeeded(buildDegreeMap(degree, courses), degree)).toBeGreaterThanOrEqual(degree.credits);
});
