const pool = require('../db');
const { embedQuestion } = require('./embed');
const findCourseCodes = require('./findCourseCodes');

// Returns the chunks that best match the question: the closest 5, or up to 40 when it names a course.
// Naming a course limits the search to chunks about or mentioning it, and
// "which courses need COSC 2436?" has far more than 5 correct matches.
async function searchCatalog(question, { useFilter = true } = {}) {
  const codes = useFilter ? findCourseCodes(question) : [];
  const limit = codes.length > 0 ? 40 : 5;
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
    [vector, codes, limit]
  );
  return rows;
}

module.exports = searchCatalog;
