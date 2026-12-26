// Credit math for degree plans. The model arranges the major's courses, and this code
// works out what is still missing so every plan reaches the credits the degree needs.

const MAX_CREDITS = 18;
const MAX_COURSES = 6;
const CREDITS_PER_SEMESTER = 15;

const AREA_NAMES = {
  Mathematics_Reasoning: 'Math and Reasoning',
  Language_Philosophy_and_Culture: 'Language, Philosophy and Culture',
  Government_Political_Science: 'Government and Political Science'
};
const areaName = (area) => AREA_NAMES[area] || area.replaceAll('_', ' ');

// "cosc1336" -> "COSC 1336"
function normalizeCode(code) {
  return String(code).trim().toUpperCase().replace(/^([A-Z]{2,4})\s*-?\s*(\d{4})$/, '$1 $2');
}

// UH course numbers carry their credits in the second digit: MATH 2413 is 4 credits
function creditsFromCode(code) {
  return Number(code.match(/^[A-Z]{2,4} \d(\d)\d\d$/)?.[1] || 0);
}

const isRequired = (course) => !/elective|sequence/i.test(course.requirement_type);
const sumCredits = (courses) => courses.reduce((sum, c) => sum + Number(c.credits), 0);
const allCourses = (plan) => plan.semesters.flatMap(s => s.courses);

function completedCredits(completed, degreeCourses) {
  const known = new Map(degreeCourses.map(c => [c.id, c.credits]));
  return [...new Set(completed)].reduce((sum, code) => sum + (known.get(code) ?? creditsFromCode(code)), 0);
}

// Returns one entry for each 3 hour core course that the given courses do not cover yet
function missingCore(codes, core) {
  const unused = new Set(codes);
  const matches = (area) => area.courses.filter(c => unused.has(c.code));
  const missing = [];

  // one course cannot count twice, so fill the areas with the fewest options first
  const areas = Object.entries(core).sort((a, b) => matches(a[1]).length - matches(b[1]).length);
  for (const [name, area] of areas) {
    let hours = Number(area.hours);
    for (const course of matches(area)) {
      if (hours <= 0) break;
      hours -= Number(course.credits);
      unused.delete(course.code);
    }
    for (; hours > 0; hours -= 3) missing.push(name);
  }
  return missing;
}

// How many semesters are left: enough for the credits and for the longest prerequisite chain
function semestersNeeded(degreeCourses, completed, creditsLeft) {
  const byId = new Map(degreeCourses.map(c => [c.id, c]));
  const depth = (id, path = []) => {
    if (!byId.has(id) || completed.includes(id) || path.includes(id)) return 0;
    const needed = byId.get(id).prerequisites.map(p =>
      Math.min(...[].concat(p).filter(x => byId.has(x)).map(x => depth(x, [...path, id])), Infinity));
    return 1 + Math.max(0, ...needed.filter(Number.isFinite));
  };
  const longestChain = Math.max(0, ...degreeCourses.filter(isRequired).map(c => depth(c.id)));
  return Math.min(8, Math.max(1, longestChain, Math.ceil(creditsLeft / CREDITS_PER_SEMESTER)));
}

function semesterNames(start, count) {
  let [season, year] = start.split(' ');
  year = Number(year);
  return Array.from({ length: count }, () => {
    const name = `${season} ${year}`;
    if (season === 'Fall') { season = 'Spring'; year++; } else season = 'Fall';
    return name;
  });
}

// Finds invented courses and required courses that were left out
function findCourseProblems(plan, degreeCourses, completed = []) {
  if (!Array.isArray(plan?.semesters)) return [];
  const listed = new Set(degreeCourses.map(c => c.id));
  const planned = new Set(allCourses(plan).map(c => c.code));
  return [
    ...[...planned].filter(code => !listed.has(code)).map(code => `${code} is not in this degree's course list`),
    ...degreeCourses
      .filter(c => isRequired(c) && !planned.has(c.id) && !completed.includes(c.id))
      .map(c => `${c.id} is required but missing from the plan`)
  ];
}

// Adds the missing core courses, then electives, until the plan reaches the credits it needs
function fillCredits(plan, { core, completed, creditsLeft }) {
  const add = (course) => {
    const open = plan.semesters
      .filter(s => s.courses.length < MAX_COURSES && sumCredits(s.courses) + course.credits <= MAX_CREDITS)
      .sort((a, b) => sumCredits(a.courses) - sumCredits(b.courses));
    if (open.length === 0) return false;
    open[0].courses.push(course);
    return true;
  };

  const codes = [...completed, ...allCourses(plan).map(c => c.code)];
  for (const area of missingCore(codes, core)) {
    add({ code: 'Core', name: areaName(area), credits: 3, type: 'Core', area, placeholder: true });
  }
  while (sumCredits(allCourses(plan)) < creditsLeft) {
    if (!add({ code: 'Elective', name: 'Your choice', credits: 3, type: 'Elective', placeholder: true })) break;
  }
  for (const semester of plan.semesters) semester.totalCredits = sumCredits(semester.courses);
  return plan;
}

module.exports = {
  normalizeCode, completedCredits, missingCore, semestersNeeded, semesterNames,
  findCourseProblems, fillCredits, sumCredits, allCourses, isRequired, areaName
};
