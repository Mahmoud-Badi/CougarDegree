// Embeds every chunk in rag/chunks.json and replaces the contents of catalog_chunks
// Run with: npm run rag:load
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { embedDocuments } = require('./embed');

async function main() {
  const chunks = JSON.parse(fs.readFileSync(path.join(__dirname, 'chunks.json'), 'utf8'));
  const embeddings = await embedDocuments(chunks);

  // Neon recommends the direct (unpooled) connection for schema changes
  const db = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await db.connect();
  try {
    // all or nothing: if any step fails, the old rows stay in place
    await db.query('BEGIN');
    await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    await db.query('DELETE FROM catalog_chunks');
    for (const [i, c] of chunks.entries()) {
      await db.query(
        `INSERT INTO catalog_chunks
           (id, course_code, title, section, catalog_year, url, mentions, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [c.id, c.courseCode, c.title, c.section, c.catalogYear, c.url, c.mentions, c.content, JSON.stringify(embeddings[i])]
      );
    }
    await db.query('COMMIT');
    console.log(`Loaded ${chunks.length} chunks`);
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error('Load failed:', error.message);
  process.exit(1);
});
