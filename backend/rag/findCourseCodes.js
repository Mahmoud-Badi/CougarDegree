// Finds the course codes in a student's question, such as "cosc3360" or "COSC 3360 before 3320"
function findCourseCodes(question) {
  const codes = new Set();
  let subject = null;
  for (const [, newSubject, number] of question.matchAll(/(?:\b(COSC|MATH)[\s-]*|\b)(\d{4})\b/gi)) {
    if (newSubject) subject = newSubject.toUpperCase();
    if (subject) codes.add(`${subject} ${number}`); // a bare number reuses the last subject
  }
  return [...codes];
}

module.exports = findCourseCodes;
