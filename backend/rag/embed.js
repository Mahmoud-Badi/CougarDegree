const { postToGemini } = require('./gemini');

const MODEL = 'gemini-embedding-2';
const DIMENSIONS = 768; // must match vector(768) in schema.sql
const BATCH_SIZE = 50;

// Turns up to 100 texts into vectors, in the same order
async function embed(texts) {
  const data = await postToGemini(`${MODEL}:batchEmbedContents`, {
    requests: texts.map(text => ({
      model: `models/${MODEL}`,
      content: { parts: [{ text }] },
      output_dimensionality: DIMENSIONS
    }))
  });
  return data.embeddings.map(e => e.values);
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

// No rate limit retry here: a student should get a quick error, not a one minute wait
async function embedQuestion(question) {
  const [vector] = await embed([`task: question answering | query: ${question}`]);
  return vector;
}

module.exports = { embedDocuments, embedQuestion };
