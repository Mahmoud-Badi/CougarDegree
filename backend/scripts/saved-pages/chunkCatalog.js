// Reads every saved catalog page in importer/raw/saved-pages and writes all chunks to importer/raw/chunks.json
// Run with: npm run catalog:chunk
import fs from 'node:fs';
import path from 'node:path';
import { parseCourses, findCourseIds } from './parseCourses.js';
import parseProgram from './parseProgram.js';

const rawDir = path.join(import.meta.dirname, '../../../importer/raw/saved-pages');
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

fs.writeFileSync(path.join(import.meta.dirname, '../../../importer/raw/chunks.json'), JSON.stringify([...chunks.values()], null, 2));
console.log(`Wrote ${chunks.size} chunks`);
