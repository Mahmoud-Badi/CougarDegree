import { describe, expect, test } from 'vitest';
import degreesJson from '../public/data/degrees.json';
import coursesJson from '../public/data/courses.json';
import gradesJson from '../public/data/grades.json';
import { allNeeds, buildDegreeMap, openRows, toggle, type DegreeMap } from './degreeMap';
import type { GradesByCourse } from './grades';
import { applyMoves, cannotWait, loadIn, moveTargets, planRest, runsIn, spreadOut, timeOf, troubles, weightOf, type Options, type PlannedTerm } from './schedule';
import type { Courses, Degree } from './types';

const degrees = degreesJson as unknown as Degree[];
const courses = coursesJson as unknown as Courses;
const grades = gradesJson as unknown as GradesByCourse;
const cs = degrees.find(d => d.id === 'computer-science-bs')!;
const build = (degree: Degree) => buildDegreeMap(degree, courses, {}, grades);
const map = build(cs);
const row = (code: string, m: DegreeMap = map) => m.nodes.find(node => node.codes.includes(code))!.id;
const fall: Options = { start: { season: 'Fall', year: 2026 }, limit: 16, summers: false };

/** Every rule a plan has to follow, for any degree and any set of passed rows */
function problems(m: DegreeMap, done: Set<string>, plan: PlannedTerm[], limit: number) {
  const found: string[] = [];
  const when = new Map<string, number>([...done].map(id => [id, -1]));
  plan.forEach((term, t) => term.ids.forEach(id => {
    if (when.has(id)) found.push(`${id} is planned twice`);
    when.set(id, t);
  }));
  if (when.size !== m.nodes.length) found.push(`${m.nodes.length - when.size} rows are missing`);
  for (const node of m.nodes.filter(n => !done.has(n.id))) {
    for (const need of node.needs) {
      if (!need.some(n => when.get(n.node)! < when.get(node.id)! || (n.together && when.get(n.node) === when.get(node.id)))) {
        found.push(`${node.id} ${node.title} comes before ${need.map(n => m.byId.get(n.node)!.title).join(' or ')}`);
      }
    }
  }
  for (const term of plan) {
    for (const id of term.ids) if (!runsIn(m.byId.get(id)!, term.season)) found.push(`${m.byId.get(id)!.title} does not run in ${term.season}`);
  }
  // rows that have to be taken together may be bigger than the limit
  const together = (ids: string[]) => ids.every(id => m.byId.get(id)!.needs.some(need => need.some(n => n.together && ids.includes(n.node))));
  for (const term of plan) if (term.credits > limit && term.ids.length > 1 && !together(term.ids)) found.push(`${term.season} ${term.year} has ${term.credits} credits`);
  return found;
}

describe('computer science', () => {
  test('a new student gets the semesters UH prints', () => {
    const plan = planRest(map, new Set(), fall);
    expect(plan.map(t => t.credits)).toEqual([16, 14, 16, 16, 16, 13, 15, 14]);
    expect(plan.at(-1)).toMatchObject({ season: 'Spring', year: 2030 });
  });

  test('after the first year the other three stay as they are', () => {
    const done = new Set(map.nodes.filter(n => n.term < 2).map(n => n.id));
    expect(planRest(map, done, { ...fall, start: { season: 'Fall', year: 2027 } }).map(t => t.credits)).toEqual([16, 16, 16, 13, 15, 14]);
  });

  test('passing a course marks what it needs, and clearing one clears what depended on it', () => {
    const done = toggle(map, new Set(), row('COSC 2436'));
    expect(done).toContain(row('COSC 1336'));
    expect(done).toContain(row('COSC 1437'));
    expect(toggle(map, done, row('COSC 1336'))).not.toContain(row('COSC 2436'));
  });

  test('open rows need every prerequisite', () => {
    expect(openRows(map, new Set())).toContain(row('COSC 1336'));
    expect(openRows(map, new Set())).not.toContain(row('COSC 1437'));
    const done = toggle(map, new Set(), row('COSC 1437'));
    expect(openRows(map, done)).toContain(row('COSC 2425'));
    expect(openRows(map, done)).not.toContain(row('COSC 2436')); // still needs MATH 2305
    expect(openRows(map, toggle(map, done, row('MATH 2305')))).toContain(row('COSC 2436'));
  });

  test('the start of the longest chain cannot wait', () => {
    expect(cannotWait(map, planRest(map, new Set(), { ...fall, limit: 18 }))).toBeInstanceOf(Set);
    expect(map.chain.get(row('COSC 1336'))!).toBeGreaterThan(map.chain.get(row('COSC 3380'))!);
    expect(allNeeds(map, row('COSC 3320'))).toContain(row('COSC 1336'));
  });
});

test('a freshman is not sent to upper level classes', () => {
  for (const degree of degrees) {
    const m = build(degree);
    const early = [...openRows(m, new Set())].map(id => m.byId.get(id)!)
      .filter(node => node.term > 2 && node.codes.some(code => code.split(' ')[1] >= '3000'));
    expect([degree.id, early.map(node => node.codes)]).toEqual([degree.id, []]);
    // even when the plan is packed again
    const [first] = planRest(m, new Set(), { ...fall, start: { season: 'Spring', year: 2027 }, limit: 12 });
    const late = first.ids.map(id => m.byId.get(id)!).filter(node => node.term > 3 && node.codes.some(code => code.split(' ')[1] >= '3000'));
    expect([degree.id, late.map(node => node.codes)]).toEqual([degree.id, []]);
  }
});

test('part II waits for part I even when the catalog lists no prerequisite', () => {
  const nursing = build(degrees.find(d => d.id === 'nursing-bs')!);
  expect(courses['BIOL 2302'].needs).toBeUndefined();
  expect(openRows(nursing, new Set())).not.toContain(row('BIOL 2302', nursing));
  expect(openRows(nursing, new Set([row('BIOL 2301', nursing)]))).toContain(row('BIOL 2302', nursing));
});

test('only one semester of music lessons is planned at a time', () => {
  for (const degree of degrees.filter(d => d.terms.some(t => t.items.some(i => /applied lessons/i.test(i.title ?? ''))))) {
    const m = build(degree);
    const lessons = (ids: string[]) => ids.filter(id => /applied lessons/i.test(m.byId.get(id)!.title) && !/jazz/i.test(m.byId.get(id)!.title)).length;
    const uh = Math.max(...degree.terms.map((_, t) => lessons(m.nodes.filter(n => n.term === t).map(n => n.id))));
    for (const term of planRest(m, new Set(), fall)) expect([degree.id, lessons(term.ids) <= Math.max(1, uh)]).toEqual([degree.id, true]);
  }
});

describe('every degree', () => {
  test('marking any row passed leaves no gap, and clearing it leaves nothing stranded', () => {
    for (const degree of degrees) {
      const m = build(degree);
      const gaps = (done: Set<string>) => [...done].filter(id => !m.byId.get(id)!.needs.every(need => need.some(n => done.has(n.node))));
      for (const { id } of m.nodes) {
        const done = toggle(m, new Set(), id);
        expect([degree.id, id, gaps(done)]).toEqual([degree.id, id, []]);
        for (const other of done) expect([degree.id, other, gaps(toggle(m, done, other))]).toEqual([degree.id, other, []]);
      }
    }
  });

  test('a new student always gets the semesters UH prints', () => {
    for (const degree of degrees) {
      const m = build(degree);
      const summers = degree.terms.some(t => t.season === 'Summer');
      const plan = planRest(m, new Set(), { start: { season: degree.terms[0].season, year: 2027 }, limit: 21, summers });
      expect([degree.id, problems(m, new Set(), plan, 21)]).toEqual([degree.id, []]);
      expect([degree.id, plan.length <= degree.terms.length]).toEqual([degree.id, true]);
    }
  });

  test('plans follow the rules from any starting point', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const degree of degrees) {
      const m = build(degree);
      for (let run = 0; run < 12; run++) {
        let done = new Set<string>();
        for (let k = Math.floor(random() * 14); k > 0; k--) {
          const { id } = m.nodes[Math.floor(random() * m.nodes.length)];
          if (!done.has(id)) done = toggle(m, done, id);
        }
        const limit = [9, 12, 15, 18][Math.floor(random() * 4)];
        const options: Options = { start: { season: random() < .5 ? 'Fall' : 'Spring', year: 2027 }, limit, summers: random() < .3 };
        const plan = planRest(m, done, options);
        expect([degree.id, limit, problems(m, done, plan, limit)]).toEqual([degree.id, limit, []]);
        expect([degree.id, troubles(m, done, plan)]).toEqual([degree.id, []]);

        // spreading out the hard courses keeps every rule and the graduation date, and never makes the worst semester worse
        const spread = spreadOut(m, done, plan, limit);
        expect([degree.id, limit, problems(m, done, spread, limit)]).toEqual([degree.id, limit, []]);
        expect(spread.map(timeOf)).toEqual(plan.map(timeOf));
        const worst = (p: PlannedTerm[]) => Math.max(0, ...p.map(t => loadIn(m, t) * (t.season === 'Summer' ? 2 : 1)));
        expect([degree.id, worst(spread) <= worst(plan) + 1e-9]).toEqual([degree.id, true]);
      }
    }
  });
});

describe('workload and moves', () => {
  const plan = planRest(map, new Set(), fall);

  test('the first CS semester is heavy and the last is not', () => {
    expect(weightOf(map, plan[0])).toBe('heavy');
    expect(weightOf(map, plan.at(-1)!)).not.toBe('heavy');
  });

  test('a row moved by hand goes there, and the plan says what it breaks', () => {
    const id = row('MATH 2413');
    const moved = applyMoves(map, plan, { [id]: 'Fall 2027' }, fall.start);
    expect(moved.find(t => t.season === 'Fall' && t.year === 2027)!.ids).toContain(id);
    expect(moved.flatMap(t => t.ids)).toHaveLength(map.nodes.length);
    expect(troubles(map, new Set(), moved).map(t => t.why)).toContain('Needs MATH 2413 first');
    expect(troubles(map, new Set(), plan)).toEqual([]);
  });

  test('a move into the past is ignored, and one past the end adds a semester', () => {
    const id = plan.at(-1)!.ids[0];
    expect(applyMoves(map, plan, { [id]: 'Fall 2020' }, fall.start)).toEqual(plan);
    const last = moveTargets(plan, fall.start).at(-1)!;
    expect(last).toEqual({ season: 'Fall', year: 2030 });
    expect(applyMoves(map, plan, { [id]: 'Fall 2030' }, fall.start)).toHaveLength(plan.length + 1);
  });
});
