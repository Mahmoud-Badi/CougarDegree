const parseProgram = require('./parseProgram');

// a small made-up page with the same HTML shape as a saved UH program page
const html = `<!-- saved from url=(0063)https://publications.uh.edu/preview_program.php?catoid=63&poid=777 -->
<h1>Testing Minor</h1>
<div class="program_description "><p><span class="acalog-export-remove">College &gt; Testing Minor</span></p><p>Needs 18 hours.</p></div>
<div class="custom_leftpad_20">
  <div class="acalog-core"><h2><a name="Requirements"></a>Requirements</h2></div>
  <div class="custom_leftpad_20"><div class="acalog-core"><h3><a name="Core"></a>Core</h3><ul>
    <li class="acalog-course"><a onclick="showCourse('63', '555',this)">COSC 9001&nbsp;-&nbsp; Test A</a> <strong>Credit Hours:</strong> 3.0 or</li>
    <li class="acalog-course"><a>COSC 9002&nbsp;-&nbsp; Test B</a></li></ul></div></div>
  <div class="acalog-core"><h2><a name="Notes"></a>Note(s):</h2><p>Keep a 2.0 GPA.</p></div>
</div>`;
const chunks = parseProgram(html);

test('makes an overview chunk plus one per section, and skips sections with only a heading', () => {
  expect(chunks.map(c => c.section)).toEqual([
    'Testing Minor: Overview',
    'Testing Minor: Requirements > Core',
    'Testing Minor: Note(s)'
  ]);
});

test('starts each chunk with its program and section, and leaves out the page navigation', () => {
  expect(chunks[0].content).toBe('Testing Minor: Overview\nNeeds 18 hours.');
  expect(chunks[1].content).toBe(
    'Testing Minor: Requirements > Core\nCOSC 9001 - Test A Credit Hours: 3.0 or\nCOSC 9002 - Test B'
  );
});

test('links to the exact section and records the courses it mentions', () => {
  expect(chunks[0].url).toBe('https://publications.uh.edu/preview_program.php?catoid=63&poid=777');
  expect(chunks[1].url).toBe('https://publications.uh.edu/preview_program.php?catoid=63&poid=777#Core');
  expect(chunks[1].mentions).toEqual(['COSC 9001', 'COSC 9002']);
  expect(chunks[1].courseCode).toBeNull();
});

test('gives every chunk its own readable id', () => {
  expect(chunks.map(c => c.id)).toEqual([
    'program-testing-minor-overview',
    'program-testing-minor-requirements-core',
    'program-testing-minor-note-s'
  ]);
});

test('returns nothing for a page that is not a program', () => {
  expect(parseProgram('<h1>Course list</h1>')).toEqual([]);
});
