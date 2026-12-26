const normalize = (code) => String(code).trim().toUpperCase();

// Finds courses that come before their prerequisites or corequisites
function findOrderProblems(plan, degreeCourses, completedCourses = []) {
  const degree = new Map(degreeCourses.map(c => [normalize(c.id), c]));
  const taken = new Set(completedCourses.map(normalize)); // grows one semester at a time
  const problems = [];

  // "needed" is one course code, or a list where any one of the courses is enough.
  // Courses the degree data does not list are skipped, the planner cannot schedule them.
  const listed = (needed) => [].concat(needed).filter(id => degree.has(id));
  const isMissing = (needed, done) => listed(needed).length > 0 && ![].concat(needed).some(id => done.has(id));

  plan.semesters.forEach(({ courses = [] }, semesterIndex) => {
    const codes = courses.map(c => normalize(c.code));
    const takenOrNow = new Set([...taken, ...codes]);

    for (const code of codes) {
      const { prerequisites = [], corequisites = [] } = degree.get(code) || {};
      for (const needed of prerequisites) {
        if (isMissing(needed, taken)) {
          problems.push({ code, semesterIndex, needs: `${listed(needed).join(' or ')} in an earlier semester` });
        }
      }
      for (const needed of corequisites) {
        if (isMissing(needed, takenOrNow)) {
          problems.push({ code, semesterIndex, needs: `${listed(needed).join(' or ')} in the same or an earlier semester` });
        }
      }
    }
    codes.forEach(code => taken.add(code));
  });

  return problems;
}

// Checks a generated plan and returns a list of problems (an empty list means it is fine).
// The model writes the plan, but plain code decides whether it follows the rules.
function validateDegreePlan(plan, degreeCourses, completedCourses = []) {
  if (!Array.isArray(plan?.semesters) || plan.semesters.length === 0) {
    return ['The plan has no semesters'];
  }

  const completed = new Set(completedCourses.map(normalize));
  const firstSeen = new Map(); // course code -> name of the semester it was first listed in
  const problems = [];

  for (const { semesterName, courses = [] } of plan.semesters) {
    for (const course of courses) {
      const code = normalize(course.code);
      if (completed.has(code)) {
        problems.push(`${code} is already completed but is in ${semesterName}`);
      }
      if (firstSeen.get(code) === semesterName) {
        problems.push(`${code} is listed twice in ${semesterName}`);
      } else if (firstSeen.has(code)) {
        problems.push(`${code} is in both ${firstSeen.get(code)} and ${semesterName}`);
      } else {
        firstSeen.set(code, semesterName);
      }
    }
  }

  const order = findOrderProblems(plan, degreeCourses, completedCourses)
    .map(p => `${p.code} is in ${plan.semesters[p.semesterIndex].semesterName} but needs ${p.needs}`);
  return [...problems, ...order];
}

module.exports = validateDegreePlan;
module.exports.findOrderProblems = findOrderProblems;
