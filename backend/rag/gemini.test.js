jest.mock('axios');
const axios = require('axios');
const { postToGemini } = require('./gemini');

const busy = Object.assign(new Error('busy'), { response: { status: 503 } });

beforeEach(() => axios.post.mockReset());

test('tries again when Gemini is busy', async () => {
  axios.post.mockRejectedValueOnce(busy).mockRejectedValueOnce(busy).mockResolvedValueOnce({ data: 'ok' });
  await expect(postToGemini('model:generateContent', {}, { waitMs: 0 })).resolves.toBe('ok');
  expect(axios.post).toHaveBeenCalledTimes(3);
});

test('gives up after 4 tries', async () => {
  axios.post.mockRejectedValue(busy);
  await expect(postToGemini('model:generateContent', {}, { waitMs: 0 })).rejects.toThrow('busy');
  expect(axios.post).toHaveBeenCalledTimes(4);
});

test('does not try again on other errors, such as a used up quota', async () => {
  axios.post.mockRejectedValue(Object.assign(new Error('quota'), { response: { status: 429 } }));
  await expect(postToGemini('model:generateContent', {}, { waitMs: 0 })).rejects.toThrow('quota');
  expect(axios.post).toHaveBeenCalledTimes(1);
});
