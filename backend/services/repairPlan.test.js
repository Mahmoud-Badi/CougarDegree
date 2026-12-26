const repairPlan = require('./repairPlan');
const validateDegreePlan = require('./validateDegreePlan');

const degree = [
  { id: 'A', prerequisites: [], requirement_type: 'Major Electives', credits: 3 },
  { id: 'B', prerequisites: ['A'], requirement_type: 'Major Electives', credits: 3 },
  { id: 'C', prerequisites: ['B'], requirement_type: 'Major Electives', credits: 3 },
  { id: 'D', prerequisites: [], corequisites: ['C'], requirement_type: 'Major Electives', credits: 3 }
];
const plan = (...semesters) => ({
  semesters: semesters.map((codes, i) => ({ semesterName: `Semester ${i + 1}`, courses: codes.map(code => ({ code, credits: 3 })) }))
});
const codes = (p) => p.semesters.map(s => s.courses.map(c => c.code).sort().join(''));

test('moves courses later until every prerequisite comes first', () => {
  const fixed = repairPlan(plan(['A', 'B', 'C', 'D'], [], [], []), degree);
  expect(validateDegreePlan(fixed, degree)).toEqual([]);
  expect(codes(fixed)).toEqual(['A', 'B', 'CD', '']);
});

test('leaves a correct plan alone', () => {
  expect(codes(repairPlan(plan(['A'], ['B'], ['C', 'D']), degree))).toEqual(['A', 'B', 'CD']);
});

test('stops when there is no room, and the checker still reports it', () => {
  const stuck = repairPlan(plan(['A', 'B', 'C']), degree);
  expect(codes(stuck)).toEqual(['ABC']);
  expect(validateDegreePlan(stuck, degree)).toHaveLength(2);
});

test('drops repeated, completed and invented courses', () => {
  const fixed = repairPlan(plan(['A', 'X'], ['A', 'B'], ['C']), degree, { completed: ['C'] });
  expect(codes(fixed)).toEqual(['A', 'B', '']);
});

test('adds a missing required course where its prerequisites allow', () => {
  const required = degree.map(c => (c.id === 'B' ? { ...c, requirement_type: 'Major Core' } : c));
  const fixed = repairPlan(plan(['A'], ['C'], []), required);
  expect(codes(fixed)).toEqual(['A', 'B', 'C']);
});

test('adds a missing course to the lightest semester that works', () => {
  const required = [...degree, { id: 'E', prerequisites: ['A'], requirement_type: 'Core', credits: 3 }];
  const uneven = plan(['A'], ['B'], ['C']);
  uneven.semesters.forEach((s, i) => { s.courses[0].credits = [1, 5, 3][i]; });
  expect(codes(repairPlan(uneven, required))).toEqual(['A', 'B', 'CE']);
});

test('drops electives over the credit limit, but not ones other courses need', () => {
  const required = degree.map(c => (c.id === 'B' ? { ...c, requirement_type: 'Major Core' } : c));
  const full = plan(['A'], ['B'], ['C']);
  full.semesters.forEach(s => { s.courses[0].credits = 3; });
  expect(codes(repairPlan(full, required, { creditLimit: 3 }))).toEqual(['A', 'B', '']);
});
