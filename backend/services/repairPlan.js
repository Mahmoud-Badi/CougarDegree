const { findOrderProblems } = require('./validateDegreePlan');
const { allCourses, isRequired, sumCredits } = require('./planCredits');

// Fixes the mistakes the model makes most often, so students get a plan that follows the rules.
// "toCourse" turns a course from the degree data into a plan entry.
// "creditLimit" is the room left for the major's courses after the missing core courses.
function repairPlan(plan, degreeCourses, { completed = [], creditLimit = Infinity, toCourse = (c) => ({ code: c.id, credits: c.credits }) } = {}) {
  const known = new Set(degreeCourses.map(c => c.id));
  const seen = new Set(completed);

  // drop repeated, completed and invented courses
  for (const semester of plan.semesters) {
    semester.courses = semester.courses.filter(({ code }) => {
      if (!known.has(code) || seen.has(code)) return false;
      seen.add(code);
      return true;
    });
  }

  // Try each missing required course in every semester and keep the best result:
  // the fewest order problems, then the smallest heaviest semester
  const problems = () => findOrderProblems(plan, degreeCourses, completed).length;
  for (const course of degreeCourses.filter(c => isRequired(c) && !seen.has(c.id))) {
    const original = plan.semesters.map(s => s.courses);
    const tries = original.map((_, i) => {
      plan.semesters.forEach((s, j) => { s.courses = [...original[j], ...(i === j ? [toCourse(course)] : [])]; });
      repairOrder(plan, degreeCourses, completed);
      return {
        courses: plan.semesters.map(s => s.courses),
        problems: problems(),
        heaviest: Math.max(...plan.semesters.map(s => sumCredits(s.courses)))
      };
    });
    const [best] = tries.sort((a, b) => a.problems - b.problems || a.heaviest - b.heaviest);
    plan.semesters.forEach((s, i) => { s.courses = best.courses[i]; });
  }

  repairOrder(plan, degreeCourses, completed);

  // drop electives that go over the limit, latest first, unless another course needs them
  const electives = new Set(degreeCourses.filter(c => !isRequired(c)).map(c => c.id));
  for (const semester of [...plan.semesters].reverse()) {
    for (const course of [...semester.courses].reverse()) {
      if (!electives.has(course.code) || sumCredits(allCourses(plan)) - course.credits < creditLimit) continue;
      const kept = semester.courses;
      const before = problems();
      semester.courses = kept.filter(c => c !== course);
      if (problems() > before) semester.courses = kept;
    }
  }
  return plan;
}

// Moves any course that comes before its prerequisites to the next semester, until the order is right.
// Courses in the last semester have nowhere to go, so those problems are left for the checker to report.
function repairOrder(plan, degreeCourses, completed) {
  const last = plan.semesters.length - 1;
  const maxMoves = plan.semesters.flatMap(s => s.courses).length * plan.semesters.length;

  for (let moves = 0; moves < maxMoves; moves++) {
    const problem = findOrderProblems(plan, degreeCourses, completed).find(p => p.semesterIndex < last);
    if (!problem) break;
    const from = plan.semesters[problem.semesterIndex].courses;
    const [course] = from.splice(from.findIndex(c => c.code === problem.code), 1);
    plan.semesters[problem.semesterIndex + 1].courses.push(course);
  }
  return plan;
}

module.exports = repairPlan;
