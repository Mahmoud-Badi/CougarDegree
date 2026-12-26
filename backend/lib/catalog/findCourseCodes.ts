import { SUBJECTS } from '../data';

// Finds the course codes in a student's question, such as "cosc3360" or "COSC 3360 before 3320"
export function findCourseCodes(question: string): string[] {
  const codes = new Set<string>();
  let subject: string | null = null;
  for (const [, word, number] of question.matchAll(/(?:\b([a-z]{3,4})[\s-]*|\b)(\d{4})\b/gi)) {
    if (word && SUBJECTS.has(word.toUpperCase())) subject = word.toUpperCase();
    else if (word) continue; // "fall 2026" is a date, not a course
    if (subject) codes.add(`${subject} ${number}`); // a bare number reuses the last subject
  }
  return [...codes];
}
