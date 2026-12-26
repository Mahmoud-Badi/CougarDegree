// Reads every saved catalog page in rag/raw and writes all chunks to rag/chunks.json
// Run with: npm run rag:chunk
const fs = require('fs');
const path = require('path');
const { parseCourses, findCourseIds } = require('./parseCourses');
const parseProgram = require('./parseProgram');

const rawDir = path.join(__dirname, 'raw');
const pages = fs.readdirSync(rawDir)
  .filter(name => name.endsWith('.html'))
  .map(name => ({ name, html: fs.readFileSync(path.join(rawDir, name), 'utf8') }));

// one page often links to a course that another page describes, so collect ids from all of them
const courseIds = Object.assign({}, ...pages.map(page => findCourseIds(page.html)));

const chunks = new Map(); // keyed by id, so a page saved twice adds nothing
for (const { name, html } of pages) {
  const found = [...parseCourses(html, courseIds), ...parseProgram(html)];
  found.forEach(chunk => chunks.set(chunk.id, chunk));
  console.log(`${found.length} chunks from ${name}`);
}

fs.writeFileSync(path.join(__dirname, 'chunks.json'), JSON.stringify([...chunks.values()], null, 2));
console.log(`Wrote ${chunks.size} chunks`);
