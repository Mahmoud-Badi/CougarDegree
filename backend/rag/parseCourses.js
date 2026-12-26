const cheerio = require('cheerio');
const { CATALOG_YEAR, clean, courseCodesIn } = require('./text');

const CATALOG_ID = '63'; // 2026-2027 Undergraduate Catalog
const BASE_URL = 'https://publications.uh.edu';

// A course listing does not give each course's own id, but links to that course do.
// Returns { 'COSC 3360': '341040', ... } for every course linked from the page.
function findCourseIds(html) {
  const $ = cheerio.load(html);
  const ids = {};
  $('a[aria-label^="View course details for"]').each((_, link) => {
    const [code] = courseCodesIn(clean($(link).attr('aria-label')));
    const id = ($(link).attr('onclick') || '').match(/coid=(\d+)|showCourse\('\d+', '(\d+)'/);
    if (code && id) ids[code] = id[1] || id[2];
  });
  return ids;
}

// Turns a saved UH course listing page into chunks, one per course.
function parseCourses(html, courseIds = findCourseIds(html)) {
  const $ = cheerio.load(html);
  $('br, hr, h3').after('\n'); // keep line breaks, .text() drops tags

  const chunks = [];
  $('li > h3').each((_, heading) => {
    const [, courseCode, title] = clean($(heading).text()).match(/^([A-Z]{3,4} \d{4}) - (.+)$/) || [];
    if (!courseCode) return;

    const content = clean($(heading).parent().text());
    const mentions = courseCodesIn(content).filter(code => code !== courseCode);

    chunks.push({
      id: `course-${courseCode.replace(' ', '-').toLowerCase()}`,
      courseCode,
      title,
      section: `Course Descriptions: ${courseCode}`,
      catalogYear: CATALOG_YEAR,
      url: courseUrl(courseCode, courseIds[courseCode]),
      mentions,
      content
    });
  });
  return chunks;
}

function courseUrl(courseCode, courseId) {
  if (courseId) {
    return `${BASE_URL}/preview_course_nopop.php?catoid=${CATALOG_ID}&coid=${courseId}`;
  }
  const [subject, number] = courseCode.split(' ');
  const params = new URLSearchParams({
    'filter[27]': subject,
    'filter[29]': number,
    'filter[course_type]': '-1',
    'filter[32]': '1',
    'filter[cpage]': '1',
    'filter[exact_match]': '1',
    cur_cat_oid: CATALOG_ID,
    navoid: '24653',
    expand: '1',
    search_database: 'Filter'
  });
  return `${BASE_URL}/content.php?${params}`;
}

module.exports = { parseCourses, findCourseIds };
