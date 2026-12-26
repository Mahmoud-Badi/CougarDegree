jest.mock('./searchCatalog');
jest.mock('./gemini');
const searchCatalog = require('./searchCatalog');
const { generateJson } = require('./gemini');
const { answerQuestion } = require('./answerQuestion');

const chunk = (id, similarity) => ({ id, similarity, section: `Section ${id}`, url: `https://uh.example/${id}`, content: id });

beforeEach(() => jest.resetAllMocks());

test('says it does not know, without calling the model, when nothing is close enough', async () => {
  searchCatalog.mockResolvedValue([chunk('a', 0.6)]);
  expect(await answerQuestion('Where can I park?')).toMatchObject({ answered: false, citations: [] });
  expect(generateJson).not.toHaveBeenCalled();
});

test('says it does not know when the search finds nothing', async () => {
  searchCatalog.mockResolvedValue([]);
  expect((await answerQuestion('What is COSC 3336?')).answered).toBe(false);
});

test('says it does not know when the model gives no real source', async () => {
  searchCatalog.mockResolvedValue([chunk('a', 0.8)]);
  generateJson.mockResolvedValue({ canAnswer: true, answer: 'Made up', sources: [7] });
  expect((await answerQuestion('question')).answered).toBe(false);
});

test('returns links from our own chunks for the sources used', async () => {
  searchCatalog.mockResolvedValue([chunk('a', 0.8), chunk('b', 0.7)]);
  generateJson.mockResolvedValue({ canAnswer: true, answer: 'Yes', sources: [2, 2] });
  expect(await answerQuestion('question')).toMatchObject({
    answered: true,
    citations: [{ section: 'Section b', url: 'https://uh.example/b' }]
  });
});
