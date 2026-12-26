import { expect, test } from 'vitest';
import { findCourseCodes } from './findCourseCodes';

test.each([
  ['can I take COSC 3360 before COSC 3320?', ['COSC 3360', 'COSC 3320']],
  ['can I take COSC 3360 before 3320?', ['COSC 3360', 'COSC 3320']], // a bare number reuses the last subject
  ['is acct3367 or Math-2413 harder?', ['ACCT 3367', 'MATH 2413']],
  ['NURS 3630 and nurs 3630', ['NURS 3630']],
  ['what counts toward the math minor?', []],
  ['what should I take in fall 2026?', []],
  ['can I take ECE 2201 in fall 2027?', ['ECE 2201']]
])('%s', (question, expected) => {
  expect(findCourseCodes(question)).toEqual(expected);
});
