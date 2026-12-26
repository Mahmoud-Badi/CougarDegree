const API = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Sends one request to the Gemini API.
// Gemini sometimes answers 503 (too busy), so wait 1, 2, then 4 seconds and try again.
export async function postToGemini(path: string, body: unknown, { waitMs = 1000, retries = 3 } = {}): Promise<any> {
  const response = await fetch(`${API}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000)
  });
  if (response.ok) return response.json();
  if (response.status === 503 && retries > 0) {
    await wait(waitMs);
    return postToGemini(path, body, { waitMs: waitMs * 2, retries: retries - 1 });
  }
  const problem = await response.json().catch(() => null);
  throw new GeminiError(response.status, problem?.error?.message ?? response.statusText);
}

// Asks a Gemini model a question and returns its reply as an object matching the schema
export async function generateJson<T>({ model, prompt, schema }: { model: string; prompt: string; schema: object }): Promise<T> {
  const data = await postToGemini(`${model}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema }
  });
  const parts: { text?: string }[] = data.candidates?.[0]?.content?.parts ?? [];
  return JSON.parse(parts.map(part => part.text ?? '').join(''));
}
