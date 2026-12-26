// Runs all 25 test questions and saves the scores to rag/eval/results/<name>.json
// Run with: npm run rag:eval -- <name> [--no-filter]
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const questions = require('./questions.json');
const pool = require('../../db');
const { answerQuestion } = require('../answerQuestion');
const { generateJson } = require('../gemini');

const JUDGE_MODEL = 'gemini-3.1-flash-lite'; // a different model from the one that writes the answers

// Grades all answers in one request, to stay inside the free tier limits
async function judgeAll(items) {
  const list = items
    .map((r, i) => `[${i + 1}]\nQuestion: ${r.question}\nExpected answer: ${r.expected}\nAnswer to grade: ${r.answer}`)
    .join('\n\n');
  const grades = await generateJson({
    model: JUDGE_MODEL,
    prompt: `Grade each student-facing answer against its expected answer. Grade each one on its own.
Mark it correct only if it includes every key fact in the expected answer and contradicts none of them.
Different wording and extra true detail are fine. Missing a required course, grade or number is incorrect.
Return one grade per item, in the same order.

${list}`,
    schema: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { number: { type: 'INTEGER' }, reason: { type: 'STRING' }, correct: { type: 'BOOLEAN' } },
        required: ['number', 'reason', 'correct']
      }
    }
  });
  if (grades.length !== items.length) throw new Error(`Expected ${items.length} grades, got ${grades.length}`);
  return items.map((_, i) => grades.find(grade => grade.number === i + 1));
}

// Gemini can be rate limited or overloaded, so wait and try again
async function withRetry(task, retries = 5) {
  try {
    return await task();
  } catch (error) {
    const status = error.response?.status || error.code; // a timeout has a code but no status
    if (![429, 500, 503, 'ECONNABORTED'].includes(status) || retries === 0) throw error;
    const quota = error.response?.data?.error?.details?.find(d => d.violations)?.violations[0].quotaId || '';
    console.log(`  Gemini returned ${status} ${quota}, waiting 30 seconds...`);
    await new Promise(resolve => setTimeout(resolve, 30000));
    return withRetry(task, retries - 1);
  }
}

async function main() {
  const name = process.argv[2];
  if (!name || name.startsWith('--')) throw new Error('Give this run a name, for example: baseline');
  const useFilter = !process.argv.includes('--no-filter');

  const results = [];
  for (const item of questions) {
    const result = await withRetry(() => answerQuestion(item.question, { useFilter }));
    const retrieved = result.chunks.map(chunk => chunk.id);
    const shouldAnswer = item.expected !== null;

    results.push({
      question: item.question,
      expected: item.expected,
      answered: result.answered,
      answer: result.answer,
      citations: result.citations,
      retrieved,
      // hit: found at least one needed chunk. foundAll: found every needed chunk.
      hit: shouldAnswer ? item.sources.some(id => retrieved.includes(id)) : null,
      foundAll: shouldAnswer ? item.sources.every(id => retrieved.includes(id)) : null
    });
  }

  // "I don't know" is graded by a simple rule, only real answers need the judge
  const toJudge = results.filter(r => r.expected !== null && r.answered);
  const grades = await withRetry(() => judgeAll(toJudge));
  for (const r of results) {
    const grade = grades[toJudge.indexOf(r)];
    r.correct = grade ? grade.correct : (r.expected === null && !r.answered);
    r.reason = grade ? grade.reason : (r.correct ? 'Correctly said "I don\'t know"' : 'Answered or refused when it should not have');
    console.log(`${r.correct ? 'PASS' : 'FAIL'}  ${r.question}`);
  }

  const answerable = results.filter(r => r.expected !== null);
  const refusals = results.filter(r => r.expected === null);
  const count = (list, key) => `${list.filter(r => r[key]).length}/${list.length}`;
  const summary = {
    name,
    date: new Date().toISOString(),
    useFilter,
    hitRate: count(answerable, 'hit'),
    foundAllSources: count(answerable, 'foundAll'),
    correctAnswers: count(results, 'correct'),
    correctRefusals: count(refusals, 'correct')
  };

  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'results', `${name}.json`), JSON.stringify({ summary, results }, null, 2));
  console.log(summary);
}

main()
  .catch(error => {
    console.error('Eval failed:', error.response?.data?.error?.message || error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
