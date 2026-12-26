// Checks a generated plan and returns a list of problems (an empty list means it is fine).
// The model writes the plan, but plain code decides whether it follows the rules.
function validateDegreePlan(plan, degreeCourses, completedCourses = []) {
  if (!Array.isArray(plan?.semesters) || plan.semesters.length === 0) {
    return ['The plan has no semesters'];
  }

  const normalize = (code) => String(code).trim().toUpperCase();
  const completed = new Set(completedCourses.map(normalize));
  const prerequisites = new Map(degreeCourses.map(c => [normalize(c.id), c.prerequisites || []]));
  const earlier = new Map(); // course code -> name of the semester it was first listed in
  const problems = [];

  for (const { semesterName, courses = [] } of plan.semesters) {
    const thisSemester = new Set();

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

      for (const needed of prerequisites.get(code) || []) {
        // skip prerequisites the degree data does not list, the planner cannot schedule them
        if (prerequisites.has(needed) && !completed.has(needed) && !earlier.has(needed)) {
          problems.push(`${code} is in ${semesterName} but needs ${needed} in an earlier semester`);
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
