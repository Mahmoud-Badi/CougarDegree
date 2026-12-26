// Checks a generated plan and returns a list of problems (an empty list means it is fine).
// The model writes the plan, but plain code decides whether it follows the rules.
function validateDegreePlan(plan, degreeCourses, completedCourses = []) {
  if (!Array.isArray(plan?.semesters) || plan.semesters.length === 0) {
    return ['The plan has no semesters'];
  }

  const normalize = (code) => String(code).trim().toUpperCase();
  const completed = new Set(completedCourses.map(normalize));
  const degree = new Map(degreeCourses.map(c => [normalize(c.id), c]));
  const earlier = new Map(); // course code -> name of the semester it was first listed in
  const problems = [];

  // "needed" is one course code, or a list where any one of the courses is enough.
  // Courses the degree data does not list are skipped, the planner cannot schedule them.
  const isMissing = (needed, isTaken) => {
    const options = [].concat(needed);
    return options.some(id => degree.has(id)) && !options.some(id => completed.has(id) || isTaken(id));
  };
  const listOptions = (needed) => [].concat(needed).filter(id => degree.has(id)).join(' or ');

  for (const { semesterName, courses = [] } of plan.semesters) {
    const thisSemester = new Set();
    const sameSemester = new Set(courses.map(c => normalize(c.code)));

    for (const course of courses) {
      const code = normalize(course.code);

      if (completed.has(code)) {
        problems.push(`${code} is already completed but is in ${semesterName}`);
      }
      if (earlier.has(code)) {
        problems.push(`${code} is in both ${earlier.get(code)} and ${semesterName}`);
      } else if (thisSemester.has(code)) {
        problems.push(`${code} is listed twice in ${semesterName}`);
      }
      thisSemester.add(code);

      const { prerequisites = [], corequisites = [] } = degree.get(code) || {};
      for (const needed of prerequisites) {
        if (isMissing(needed, id => earlier.has(id))) {
          problems.push(`${code} is in ${semesterName} but needs ${listOptions(needed)} in an earlier semester`);
        }
      }
      for (const needed of corequisites) {
        if (isMissing(needed, id => earlier.has(id) || sameSemester.has(id))) {
          problems.push(`${code} is in ${semesterName} but needs ${listOptions(needed)} in the same or an earlier semester`);
        }
      }
    }

    // added after the loop, so courses in the same semester do not count as "earlier"
    for (const code of thisSemester) {
      if (!earlier.has(code)) earlier.set(code, semesterName);
    }
  }

  return problems;
}

module.exports = validateDegreePlan;
