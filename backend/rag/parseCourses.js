const cheerio = require('cheerio');

const CATALOG_ID = '63'; // 2026-2027 Undergraduate Catalog
const CATALOG_YEAR = '2026-2027';
const BASE_URL = 'https://publications.uh.edu';
const COURSE_CODE = /\b[A-Z]{3,4} \d{4}\b/g;

// Turns a saved UH course listing page into chunks, one per course.
function parseCourses(html) {
  const $ = cheerio.load(html);

  // The page does not give a course's own id, but links from other courses do
  const courseIds = {};
  $('a[aria-label^="View course details for"]').each((_, link) => {
    const code = $(link).attr('aria-label').replace('View course details for', '').trim();
    const id = ($(link).attr('onclick') || '').match(/coid=(\d+)/);
    if (id) courseIds[code] = id[1];
  });

  $('br, hr, h3').after('\n'); // keep line breaks, .text() drops tags

  const chunks = [];
  $('li > h3').each((_, heading) => {
    const [, courseCode, title] = clean($(heading).text()).match(/^([A-Z]{3,4} \d{4}) - (.+)$/) || [];
    if (!courseCode) return;

    const content = clean($(heading).parent().text());
    const mentions = [...new Set(content.match(COURSE_CODE))].filter(code => code !== courseCode);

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

// Collapse spaces, remove spaces before punctuation, and drop empty lines
function clean(text) {
  return text
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').replace(/ ([,;.])/g, '$1').trim())
    .filter(Boolean)
    .join('\n');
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

module.exports = parseCourses;
