const findCourseCodes = require('./findCourseCodes');

test.each([
  ['can I take COSC 3360 before COSC 3320?', ['COSC 3360', 'COSC 3320']],
  ['can I take COSC 3360 before 3320?', ['COSC 3360', 'COSC 3320']], // a bare number reuses the last subject
  ['is cosc3360 or Math-2413 harder?', ['COSC 3360', 'MATH 2413']],
  ['COSC 3360 and cosc 3360', ['COSC 3360']],
  ['what counts toward the math minor?', []],
  ['what should I take in fall 2026?', []] // a year with no subject before it
])('%s', (question, expected) => {
  expect(findCourseCodes(question)).toEqual(expected);
});
