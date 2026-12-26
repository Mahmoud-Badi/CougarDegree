const pool = require('../db');
const { embedQuestion } = require('./embed');

// Returns the k chunks whose meaning is closest to the question
async function searchCatalog(question, k = 5) {
  const vector = JSON.stringify(await embedQuestion(question));
  // <=> is cosine distance (0 = same direction), so 1 - distance is similarity
  const { rows } = await pool.query(
    `SELECT id, course_code, title, section, url, content,
            1 - (embedding <=> $1) AS similarity
     FROM catalog_chunks
     ORDER BY embedding <=> $1
     LIMIT $2`,
    [vector, k]
  );
  return rows;
}

module.exports = searchCatalog;
