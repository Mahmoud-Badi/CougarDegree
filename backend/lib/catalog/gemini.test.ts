import { beforeEach, expect, test, vi } from 'vitest';
import { postToGemini } from './gemini';

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', fetchMock);
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const send = () => postToGemini('model:generateContent', {}, { waitMs: 0 });

beforeEach(() => fetchMock.mockReset());

test('tries again when Gemini is busy', async () => {
  fetchMock.mockResolvedValueOnce(reply(503)).mockResolvedValueOnce(reply(503)).mockResolvedValueOnce(reply(200, 'ok'));
  await expect(send()).resolves.toBe('ok');
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

test('gives up after 4 tries', async () => {
  fetchMock.mockImplementation(async () => reply(503));
  await expect(send()).rejects.toMatchObject({ status: 503 });
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

test('does not try again on other errors, such as a used up quota', async () => {
  fetchMock.mockResolvedValue(reply(429, { error: { message: 'quota' } }));
  await expect(send()).rejects.toMatchObject({ status: 429, message: 'quota' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
