// Puts the passages written by importer/build.py into Postgres, then embeds the ones without a vector.
// Safe to stop and run again: it continues where the Gemini quota ran out.
// Run with: npm run catalog:load
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { embedPassages } from '../lib/catalog/embed';
import { GeminiError } from '../lib/catalog/gemini';

type Passage = { id: string; code: string | null; title: string; section: string; year: string; url: string; content: string };
const here = (path: string) => new URL(path, import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(here(path), 'utf8'));

const BATCH = 50;
const passages: Passage[] = read('../../importer/raw/passages.json');
const courses = read('../public/data/courses.json');
const degrees: { terms: { items: { options?: string[][] }[] }[] }[] = read('../public/data/degrees.json');
const onMaps = [...new Set(degrees.flatMap(d => d.terms.flatMap(t => t.items.flatMap(i => i.options?.flat() ?? []))))];

const mentions = ({ code, content }: Passage) =>
  [...new Set(content.match(/\b[A-Z]{3,4} \d{4}\b/g) ?? [])].filter(c => c !== code && c in courses);

const db = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await db.connect();
await db.query(readFileSync(here('./schema.sql'), 'utf8'));

// A passage whose text changed loses its vector and is embedded again
await db.query(
  `INSERT INTO passages (id, code, title, section, year, url, mentions, content)
   SELECT id, code, title, section, year, url, ARRAY(SELECT jsonb_array_elements_text(mentions)), content
   FROM jsonb_to_recordset($1) AS p(id text, code text, title text, section text, year text, url text, mentions jsonb, content text)
   ON CONFLICT (id) DO UPDATE SET
     code = excluded.code, title = excluded.title, section = excluded.section, year = excluded.year,
     url = excluded.url, mentions = excluded.mentions, content = excluded.content,
     embedding = CASE WHEN passages.content = excluded.content THEN passages.embedding END`,
  [JSON.stringify(passages.map(p => ({ ...p, mentions: mentions(p) })))]
);
await db.query('DELETE FROM answers'); // saved answers may quote old text
await db.query('DELETE FROM passages WHERE NOT id = ANY($1)', [passages.map(p => p.id)]);
console.log(`Stored ${passages.length} passages`);

let failures = 0;
while (failures < 4) {
  const { rows } = await db.query(
    `SELECT id, title, content FROM passages WHERE embedding IS NULL
     ORDER BY code IS NOT NULL, code = ANY($1) DESC, id LIMIT $2`, [onMaps, BATCH]);
  if (rows.length === 0) break;
  try {
    const vectors = await embedPassages(rows);
    await db.query(
      `UPDATE passages SET embedding = v.embedding::vector
       FROM unnest($1::text[], $2::text[]) AS v(id, embedding) WHERE passages.id = v.id`,
      [rows.map(r => r.id), vectors.map(v => JSON.stringify(v))]);
    failures = 0;
  } catch (error) {
    if (!(error instanceof GeminiError) || error.status !== 429) throw error;
    failures++;
    console.log('Gemini rate limit, waiting a minute:', error.message.match(/limit: \d+[^\n]*/)?.[0] ?? '');
    await new Promise(resolve => setTimeout(resolve, 61_000));
  }
}
const { rows: [{ done }] } = await db.query('SELECT count(embedding)::int AS done FROM passages');
console.log(`${done} of ${passages.length} passages have a vector`);
await db.end();
