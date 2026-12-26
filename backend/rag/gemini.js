const axios = require('axios');

// Sends one request to the Gemini API.
// Gemini sometimes answers 503 (too busy), so wait 1, 2, then 4 seconds and try again.
async function postToGemini(path, body, { waitMs = 1000, retries = 3 } = {}) {
  try {
    const response = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/${path}`, body, {
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY },
      timeout: 60000
    });
    return response.data;
  } catch (error) {
    if (error.response?.status !== 503 || retries === 0) throw error;
    await new Promise(resolve => setTimeout(resolve, waitMs));
    return postToGemini(path, body, { waitMs: waitMs * 2, retries: retries - 1 });
  }
}

// Asks a Gemini model a question and returns its reply as an object matching the schema
async function generateJson({ model, prompt, schema }) {
  const data = await postToGemini(`${model}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema }
  });
  const parts = data.candidates?.[0]?.content?.parts || [];
  return JSON.parse(parts.map(part => part.text || '').join(''));
}

module.exports = { postToGemini, generateJson };
