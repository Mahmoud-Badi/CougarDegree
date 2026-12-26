import { postToGemini } from './gemini';

const MODEL = 'gemini-embedding-2';
const DIMENSIONS = 768; // must match vector(768) in schema.sql

// Turns up to 100 texts into vectors, in the same order
async function embed(texts: string[]): Promise<number[][]> {
  const data = await postToGemini(`${MODEL}:batchEmbedContents`, {
    requests: texts.map(text => ({
      model: `models/${MODEL}`,
      content: { parts: [{ text }] },
      output_dimensionality: DIMENSIONS
    }))
  });
  return data.embeddings.map((e: { values: number[] }) => e.values);
}

// Gemini expects documents and questions to be labelled differently
export const embedPassages = (passages: { title: string; content: string }[]) =>
  embed(passages.map(p => `title: ${p.title} | text: ${p.content}`));

export const embedQuestion = async (question: string) =>
  (await embed([`task: question answering | query: ${question}`]))[0];
