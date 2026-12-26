// Reads every saved catalog page in rag/raw and writes all chunks to rag/chunks.json
// Run with: npm run rag:chunk
const fs = require('fs');
const path = require('path');
const parseCourses = require('./parseCourses');

const rawDir = path.join(__dirname, 'raw');
const outFile = path.join(__dirname, 'chunks.json');

const chunks = new Map(); // keyed by id, so a page saved twice adds nothing
for (const file of fs.readdirSync(rawDir).filter(name => name.endsWith('.html'))) {
  const found = parseCourses(fs.readFileSync(path.join(rawDir, file), 'utf8'));
  found.forEach(chunk => chunks.set(chunk.id, chunk));
  console.log(`${file}: ${found.length} course chunks`);
}

fs.writeFileSync(outFile, JSON.stringify([...chunks.values()], null, 2));
console.log(`Wrote ${chunks.size} chunks to ${outFile}`);
