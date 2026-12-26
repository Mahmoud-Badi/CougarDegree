const {
  normalizeCode, completedCredits, missingCore, semestersNeeded, semesterNames,
  findCourseProblems, fillCredits, sumCredits, allCourses
} = require('./planCredits');

const core = {
  Mathematics: { hours: 3, courses: [{ code: 'MATH 2413', credits: '4.0' }, { code: 'MATH 2414', credits: '4.0' }] },
  Mathematics_Reasoning: { hours: 3, courses: [{ code: 'MATH 2414', credits: '4.0' }] },
  Creative_Arts: { hours: 3, courses: [{ code: 'ARTH 1300', credits: '3.0' }] },
  Life_and_Physical_Sciences: { hours: 6, courses: [{ code: 'PHYS 2325', credits: '3.0' }] }
};
const degree = [
  { id: 'COSC 1336', credits: 3, prerequisites: [], requirement_type: 'Major Core' },
  { id: 'COSC 1437', credits: 4, prerequisites: ['COSC 1336'], requirement_type: 'Major Core' },
  { id: 'COSC 4370', credits: 3, prerequisites: [], requirement_type: 'Major Electives' }
];
const semester = (...courses) => ({ courses: courses.map(([code, credits]) => ({ code, credits })) });

test('cleans up course codes typed by students', () => {
  expect(['cosc1336', ' COSC 1336 ', 'cosc-1336'].map(normalizeCode)).toEqual(Array(3).fill('COSC 1336'));
});

test('counts completed credits, reading unknown courses from the course number', () => {
  expect(completedCredits(['COSC 1437', 'MATH 2413', 'COSC 1437', 'nonsense'], degree)).toBe(8);
});

test('finds core areas that are not covered, without counting a course twice', () => {
  expect(missingCore(['MATH 2413', 'MATH 2414', 'PHYS 2325'], core).sort())
    .toEqual(['Creative_Arts', 'Life_and_Physical_Sciences']);
  // MATH 2414 is on both math lists, but only covers one of them
  expect(missingCore(['MATH 2414'], core).filter(area => area.startsWith('Mathematics'))).toHaveLength(1);
});

test('semesters left covers both the credits and the longest prerequisite chain', () => {
  expect(semestersNeeded(degree, [], 120)).toBe(8);
  expect(semestersNeeded(degree, [], 10)).toBe(2);
  expect(semestersNeeded(degree, ['COSC 1336'], 10)).toBe(1);
});

test('names semesters from a fall or a spring start', () => {
  expect(semesterNames('Fall 2026', 3)).toEqual(['Fall 2026', 'Spring 2027', 'Fall 2027']);
  expect(semesterNames('Spring 2027', 3)).toEqual(['Spring 2027', 'Fall 2027', 'Spring 2028']);
});

test('finds invented and missing courses', () => {
  const plan = { semesters: [semester(['COSC 1336', 3], ['COSC 9999', 3])] };
  expect(findCourseProblems(plan, degree)).toEqual([
    "COSC 9999 is not in this degree's course list",
    'COSC 1437 is required but missing from the plan'
  ]);
  expect(findCourseProblems({ semesters: [semester(['COSC 1336', 3])] }, degree, ['COSC 1437'])).toEqual([]);
});

test('fills a plan up to the credits it needs, core areas first', () => {
  const plan = fillCredits({ semesters: [semester(['MATH 2413', 4]), semester(['MATH 2414', 4])] },
    { core, completed: [], creditsLeft: 26 });
  const names = allCourses(plan).filter(c => c.placeholder).map(c => c.name);
  expect(names.sort()).toEqual([
    'Creative Arts', 'Life and Physical Sciences', 'Life and Physical Sciences',
    'Your choice', 'Your choice', 'Your choice'
  ]);
  expect(sumCredits(allCourses(plan))).toBe(26);
  expect(plan.semesters.map(s => s.totalCredits)).toEqual([13, 13]);
});

test('never puts more than 18 credits in a semester', () => {
  const plan = fillCredits({ semesters: [semester(['MATH 2413', 4])] }, { core: {}, completed: [], creditsLeft: 60 });
  expect(plan.semesters[0].totalCredits).toBeLessThanOrEqual(18);
});
