const pool = require('../db');
const { embedQuestion } = require('./embed');
const findCourseCodes = require('./findCourseCodes');

// Returns the k chunks that best match the question.
// If the question names courses, only chunks about or mentioning those courses can match.
async function searchCatalog(question, { k = 5, useFilter = true } = {}) {
  const codes = useFilter ? findCourseCodes(question) : [];
  const vector = JSON.stringify(await embedQuestion(question));

  // <=> is cosine distance (0 = same direction), so 1 - distance is similarity
  const { rows } = await pool.query(
    `SELECT id, course_code, title, section, url, content,
            1 - (embedding <=> $1) AS similarity
     FROM catalog_chunks
     WHERE cardinality($2::text[]) = 0     -- no course named, so search everything
        OR course_code = ANY($2)           -- the course itself
        OR mentions && $2                  -- text that mentions the course
     ORDER BY COALESCE(course_code = ANY($2), false) DESC,  -- named courses always come first
              embedding <=> $1
     LIMIT $3`,
    [vector, codes, k]
  );
  return rows;
}

module.exports = searchCatalog;
