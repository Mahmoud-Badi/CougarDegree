const { parseCourses, findCourseIds } = require('./parseCourses');

// a small made-up page with the same HTML shape as a saved UH course listing
const html = `<table>
<tr><td><ul><li><h3>COSC 9001&nbsp;-&nbsp; Test Course A</h3> <strong>Credit Hours:</strong> <strong>3.0</strong><hr>
<strong>Prerequisite:</strong> A grade of C- or better in <a href="#" onclick="acalogPopup('preview_course.php?catoid=63&amp;coid=555&amp;print')" aria-label="View course details for COSC 9002">COSC 9002</a><span style="display: none !important">&nbsp;</span>&nbsp;and MATH 9100.<br>
<strong>Description</strong><br> Covers   testing.</li></ul></td></tr>
<tr><td><ul><li><h3>COSC 9002&nbsp;-&nbsp; Test Course B</h3><strong>Description</strong><br> Covers parsing.</li></ul></td></tr>
<tr><td><h3>Not a course</h3></td></tr>
</table>`;

const [a, b, ...rest] = parseCourses(html);

test('makes one chunk per course and skips other headings', () => {
  expect([a.courseCode, b.courseCode]).toEqual(['COSC 9001', 'COSC 9002']);
  expect(rest).toEqual([]);
});

test('keeps the title, prerequisite and description together as clean text', () => {
  expect(a.content).toBe([
    'COSC 9001 - Test Course A',
    'Credit Hours: 3.0',
    'Prerequisite: A grade of C- or better in COSC 9002 and MATH 9100.',
    'Description',
    'Covers testing.'
  ].join('\n'));
});

test('records which other courses the text mentions', () => {
  expect(a.mentions).toEqual(['COSC 9002', 'MATH 9100']);
  expect(b.mentions).toEqual([]);
});

test('links to the course page when its id is known, otherwise to a search for that course', () => {
  expect(b.url).toBe('https://publications.uh.edu/preview_course_nopop.php?catoid=63&coid=555');
  const params = new URL(a.url).searchParams;
  expect([params.get('filter[27]'), params.get('filter[29]')]).toEqual(['COSC', '9001']);
});

test('also reads course ids from the links on program pages', () => {
  const link = `<a aria-label="View course details for MATH 9100&nbsp;-&nbsp; Test" onclick="showCourse('63', '777',this)">x</a>`;
  expect(findCourseIds(link)).toEqual({ 'MATH 9100': '777' });
});
