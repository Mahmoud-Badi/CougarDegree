const axios = require('axios');

const MODEL = 'models/gemini-embedding-2';
const DIMENSIONS = 768; // must match vector(768) in schema.sql
const BATCH_SIZE = 50;

// Turns up to 100 texts into vectors, in the same order
async function embed(texts) {
  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/${MODEL}:batchEmbedContents`,
    {
      requests: texts.map(text => ({
        model: MODEL,
        content: { parts: [{ text }] },
        output_dimensionality: DIMENSIONS
      }))
    },
    { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, timeout: 60000 }
  );
  return response.data.embeddings.map(e => e.values);
}

// The free tier allows 100 texts per minute, so wait and retry when we hit that limit
async function embedWithRetry(texts, retries = 3) {
  try {
    return await embed(texts);
  } catch (error) {
    if (error.response?.status !== 429 || retries === 0) throw error;
    console.log('Gemini rate limit reached, waiting 60 seconds...');
    await new Promise(resolve => setTimeout(resolve, 60000));
    return embedWithRetry(texts, retries - 1);
  }
}

// Gemini expects documents and questions to be labelled differently
async function embedDocuments(chunks) {
  const texts = chunks.map(c => `title: ${c.title} | text: ${c.content}`);
  const vectors = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    vectors.push(...await embedWithRetry(texts.slice(i, i + BATCH_SIZE)));
  }
  return vectors;
}

// No retry here: a student should get a quick error, not a one minute wait
async function embedQuestion(question) {
  const [vector] = await embed([`task: question answering | query: ${question}`]);
  return vector;
}

module.exports = { embedDocuments, embedQuestion };
