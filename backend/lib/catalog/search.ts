import { db } from '../db';
import { embedQuestion } from './embed';
import { findCourseCodes } from './findCourseCodes';

export type Passage = {
  id: string;
  code: string | null;
  section: string;
  year: string;
  url: string;
  content: string;
  /** 1 is the same meaning, null when the passage or the question has no vector */
  similarity: number | null;
  /** The passage has every word of the question */
  exact: boolean;
};

const COLUMNS = 'id, code, section, year, url, content';

/** Runs without a vector when the Gemini quota is used up, so search keeps working */
async function questionVector(question: string): Promise<string | null> {
  try {
    return JSON.stringify(await embedQuestion(question));
  } catch (error) {
    console.error('Searching by words only:', (error as Error).message);
    return null;
  }
}

// Naming a course limits the search to passages about it or mentioning it, because
// "which courses need COSC 2436?" has far more correct matches than an open question.
async function searchByCode(codes: string[], vector: string | null): Promise<Passage[]> {
  const { rows } = await db.query<Passage>(
    `SELECT ${COLUMNS}, 1 - (embedding <=> $2::vector) AS similarity, true AS exact
     FROM passages
     WHERE code = ANY($1) OR mentions && $1
     ORDER BY COALESCE(code = ANY($1), false) DESC,  -- the named courses first
              id LIKE 'map-%',                       -- degree maps last
              embedding <=> $2::vector NULLS LAST, id
     LIMIT 40`,
    [codes, vector]
  );
  const maps = rows.filter(row => row.id.startsWith('map-'));
  return rows.filter(row => !maps.slice(3).includes(row)); // maps are long and say little about one course
}

// Looks by meaning and by words, then merges both rankings: a passage near the top of either
// list scores high. (Reciprocal rank fusion, with its usual constant of 60.)
async function searchOpen(question: string, vector: string | null): Promise<Passage[]> {
  const { rows } = await db.query<Passage>(
    `WITH q AS (
       SELECT plainto_tsquery('english', $1) AS every_word,
              replace(plainto_tsquery('english', $1)::text, '&', '|')::tsquery AS any_word
     ), by_meaning AS (
       SELECT id, row_number() OVER (ORDER BY embedding <=> $2::vector) AS place
       FROM passages WHERE $2::vector IS NOT NULL AND embedding IS NOT NULL
       ORDER BY embedding <=> $2::vector LIMIT 20
     ), by_words AS (
       SELECT id, row_number() OVER (ORDER BY ts_rank_cd(words, any_word, 1) DESC, id) AS place
       FROM passages, q WHERE words @@ any_word
       ORDER BY place LIMIT 20
     )
     SELECT ${COLUMNS}, 1 - (embedding <=> $2::vector) AS similarity, words @@ q.every_word AS exact
     FROM passages JOIN (
       SELECT id, sum(1.0 / (60 + place)) AS score
       FROM (SELECT * FROM by_meaning UNION ALL SELECT * FROM by_words) AS both_lists GROUP BY id
     ) AS ranked USING (id), q
     ORDER BY score DESC, id
     LIMIT 10`,
    [question, vector]
  );
  return rows;
}

export async function searchCatalog(question: string): Promise<Passage[]> {
  const vector = await questionVector(question);
  const codes = findCourseCodes(question);
  return codes.length > 0 ? searchByCode(codes, vector) : searchOpen(question, vector);
}
