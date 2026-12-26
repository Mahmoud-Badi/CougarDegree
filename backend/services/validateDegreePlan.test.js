const validateDegreePlan = require('./validateDegreePlan');

const degreeCourses = [
  { id: 'COSC 1336', credits: 3, prerequisites: [] },
  { id: 'COSC 1437', credits: 4, prerequisites: ['COSC 1336'] },
  { id: 'BIOL 4372', credits: 3, prerequisites: ['BIOL 3313'] } // BIOL 3313 is not in this list
];

// build a plan from lists of [code, credits], one list per semester
const plan = (...semesters) => ({
  semesters: semesters.map((courses, i) => ({
    semesterName: `Semester ${i + 1}`,
    courses: courses.map(([code, credits]) => ({ code, credits }))
  }))
});

test('a correct plan has no problems', () => {
  expect(validateDegreePlan(plan([['COSC 1336', 3]], [['COSC 1437', 4]]), degreeCourses)).toEqual([]);
});

test('finds a course listed twice', () => {
  expect(validateDegreePlan(plan([['HIST 1302', 3]], [['HIST 1302', 3]]), degreeCourses))
    .toEqual(['HIST 1302 is in both Semester 1 and Semester 2']);
});

test('finds a course listed twice in one semester', () => {
  expect(validateDegreePlan(plan([['HIST 1302', 3], ['HIST 1302', 3]]), degreeCourses))
    .toEqual(['HIST 1302 is listed twice in Semester 1']);
});

test('finds a course the student already completed', () => {
  expect(validateDegreePlan(plan([['COSC 1336', 3]]), degreeCourses, ['cosc 1336']))
    .toEqual(['COSC 1336 is already completed but is in Semester 1']);
});

test('finds a prerequisite in the same semester', () => {
  expect(validateDegreePlan(plan([['COSC 1336', 3], ['COSC 1437', 4]]), degreeCourses))
    .toEqual(['COSC 1437 is in Semester 1 but needs COSC 1336 in an earlier semester']);
});

test('finds a prerequisite in a later semester', () => {
  expect(validateDegreePlan(plan([['COSC 1437', 4]], [['COSC 1336', 3]]), degreeCourses)).toHaveLength(1);
});

test('accepts a prerequisite the student already completed', () => {
  expect(validateDegreePlan(plan([['COSC 1437', 4]]), degreeCourses, ['COSC 1336'])).toEqual([]);
});

test('ignores a prerequisite that the degree data does not include', () => {
  expect(validateDegreePlan(plan([['BIOL 4372', 3]]), degreeCourses)).toEqual([]);
});

test('reports a plan with no semesters', () => {
  expect(validateDegreePlan({}, degreeCourses)).toEqual(['The plan has no semesters']);
});

describe('courses with a choice of prerequisites', () => {
  // a list inside prerequisites means any one of those courses
  const courses = [
    { id: 'MATH 3339', prerequisites: [] },
    { id: 'MATH 3349', prerequisites: [] },
    { id: 'MATH 4322', prerequisites: [['MATH 3339', 'MATH 3349']] }
  ];

  test('accepts any one of them', () => {
    expect(validateDegreePlan(plan([['MATH 3349', 3]], [['MATH 4322', 3]]), courses)).toEqual([]);
  });

  test('finds when none of them comes first', () => {
    expect(validateDegreePlan(plan([['MATH 4322', 3]], [['MATH 3339', 3]]), courses))
      .toEqual(['MATH 4322 is in Semester 1 but needs MATH 3339 or MATH 3349 in an earlier semester']);
  });
});

describe('corequisites', () => {
  const courses = [
    { id: 'MATH 2413', prerequisites: [] },
    { id: 'COSC 1437', prerequisites: [], corequisites: ['MATH 2413'] }
  ];

  test('can be in the same semester, in any order', () => {
    expect(validateDegreePlan(plan([['COSC 1437', 4], ['MATH 2413', 4]]), courses)).toEqual([]);
  });

  test('can be in an earlier semester or already completed', () => {
    expect(validateDegreePlan(plan([['MATH 2413', 4]], [['COSC 1437', 4]]), courses)).toEqual([]);
    expect(validateDegreePlan(plan([['COSC 1437', 4]]), courses, ['MATH 2413'])).toEqual([]);
  });

  test('cannot be in a later semester', () => {
    expect(validateDegreePlan(plan([['COSC 1437', 4]], [['MATH 2413', 4]]), courses))
      .toEqual(['COSC 1437 is in Semester 1 but needs MATH 2413 in the same or an earlier semester']);
  });
});
