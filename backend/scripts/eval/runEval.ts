// Runs the test questions and saves the scores to scripts/eval/results/<name>.json
// Run with: npm run eval -- <name>
import { readFileSync, writeFileSync } from 'node:fs';
import { answerQuestion, type Citation } from '../../lib/catalog/answer';
import { GeminiError, generateJson } from '../../lib/catalog/gemini';
import { db } from '../../lib/db';

type Question = { question: string; expected: string | null; sources: string[] };
type Grade = { number: number; reason: string; correct: boolean };

const JUDGE_MODEL = 'gemini-3.1-flash-lite'; // not the model that writes the answers
const questions: Question[] = JSON.parse(readFileSync(new URL('./questions.json', import.meta.url), 'utf8'));

// Gemini can be rate limited or overloaded, so wait and try again
async function withRetry<T>(task: () => Promise<T>, retries = 5): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (!(error instanceof GeminiError) || ![429, 500, 503].includes(error.status) || retries === 0) throw error;
    console.log(`  Gemini returned ${error.status}, waiting 30 seconds...`);
    await new Promise(resolve => setTimeout(resolve, 30_000));
    return withRetry(task, retries - 1);
  }
}

// Grades all answers in one request, to stay inside the free tier limits
async function judgeAll(items: { question: string; expected: string | null; answer: string }[]): Promise<Grade[]> {
  const list = items
    .map((r, i) => `[${i + 1}]\nQuestion: ${r.question}\nExpected answer: ${r.expected}\nAnswer to grade: ${r.answer}`)
    .join('\n\n');
  const grades = await generateJson<Grade[]>({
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
  return items.map((_, i) => grades.find(grade => grade.number === i + 1)!);
}

const name = process.argv[2];
if (!name) throw new Error('Give this run a name, for example: all-subjects');

type Result = Question & { answered: boolean; answer: string; citations: Citation[]; retrieved: string[]; foundAll: boolean | null; correct: boolean; reason: string };
const results: Result[] = [];
for (const item of questions) {
  const result = await withRetry(async () => {
    const answer = await answerQuestion(item.question);
    if (answer.kind === 'sections') throw new GeminiError(429, 'no model available');
    return answer;
  });
  const retrieved = result.passages.map(p => p.id);
  results.push({
    ...item,
    answered: result.kind === 'answer',
    answer: result.text,
    citations: result.citations,
    retrieved,
    foundAll: item.expected === null ? null : item.sources.every(id => retrieved.includes(id)),
    correct: false,
    reason: ''
  });
}

// "I don't know" is graded by a simple rule, only real answers need the judge
const toJudge = results.filter(r => r.expected !== null && r.answered);
const grades = await withRetry(() => judgeAll(toJudge));
for (const r of results) {
  const grade = grades[toJudge.indexOf(r)];
  r.correct = grade ? grade.correct : r.expected === null && !r.answered;
  r.reason = grade?.reason ?? (r.correct ? 'Correctly said "I don\'t know"' : 'Answered or refused when it should not have');
  console.log(`${r.correct ? 'PASS' : 'FAIL'}  ${r.question}${r.correct ? '' : `\n      ${r.reason}\n      ${r.answer}`}`);
}

const count = (list: typeof results, key: 'foundAll' | 'correct') => `${list.filter(r => r[key]).length}/${list.length}`;
const answerable = results.filter(r => r.expected !== null);
const summary = {
  name,
  date: new Date().toISOString(),
  foundAllSources: count(answerable, 'foundAll'),
  correctAnswers: count(results, 'correct'),
  correctRefusals: count(results.filter(r => r.expected === null), 'correct')
};
writeFileSync(new URL(`./results/${name}.json`, import.meta.url), JSON.stringify({ summary, results }, null, 2));
console.log(summary);
await db.end();
