import { beforeEach, expect, test, vi } from 'vitest';
import { answerQuestion } from './answer';
import { GeminiError, generateJson } from './gemini';
import { searchCatalog, type Passage } from './search';

vi.mock('./search', () => ({ searchCatalog: vi.fn() }));
vi.mock('./gemini', async importOriginal => ({ ...await importOriginal<object>(), generateJson: vi.fn() }));

const search = vi.mocked(searchCatalog);
const generate = vi.mocked(generateJson);
const passage = (id: string, similarity: number | null, exact = false): Passage =>
  ({ id, code: null, year: '2026-2027', similarity, exact, section: `Section ${id}`, url: `https://uh.example/${id}`, content: id });

beforeEach(() => vi.resetAllMocks());

test('does not call the model when nothing is close enough', async () => {
  search.mockResolvedValue([passage('a', 0.6)]);
  expect(await answerQuestion('Where can I park?')).toMatchObject({ kind: 'unknown', citations: [] });
  expect(generate).not.toHaveBeenCalled();
});

test('lets the model decide when there is no vector to compare', async () => {
  search.mockResolvedValue([passage('a', null)]);
  generate.mockResolvedValue({ canAnswer: true, answer: 'Yes', sources: [1] });
  expect((await answerQuestion('question')).kind).toBe('answer');
});

test('says it does not know when the search finds nothing', async () => {
  search.mockResolvedValue([]);
  expect((await answerQuestion('What is COSC 3336?')).kind).toBe('unknown');
});

test('says it does not know when the model gives no real source', async () => {
  search.mockResolvedValue([passage('a', 0.8)]);
  generate.mockResolvedValue({ canAnswer: true, answer: 'Made up', sources: [7] });
  expect((await answerQuestion('question')).kind).toBe('unknown');
});

test('returns links from our own passages for the sources used', async () => {
  search.mockResolvedValue([passage('a', 0.8), passage('b', 0.7)]);
  generate.mockResolvedValue({ canAnswer: true, answer: 'Yes', sources: [2, 2] });
  expect(await answerQuestion('question')).toMatchObject({ kind: 'answer', citations: [{ url: 'https://uh.example/b' }] });
});

test('uses the second model, then the sections alone, when the quota runs out', async () => {
  search.mockResolvedValue([passage('a', 0.8)]);
  generate.mockRejectedValueOnce(new GeminiError(429, 'quota')).mockResolvedValueOnce({ canAnswer: true, answer: 'Yes', sources: [1] });
  expect((await answerQuestion('question')).kind).toBe('answer');
  generate.mockRejectedValue(new GeminiError(429, 'quota'));
  expect(await answerQuestion('question')).toMatchObject({ kind: 'sections', citations: [{ url: 'https://uh.example/a' }] });
});
