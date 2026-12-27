import { after } from 'next/server';
import { answerQuestion } from '@/lib/catalog/answer';
import { countVisit, saveAnswer, savedAnswer } from '@/lib/catalog/limits';

export const maxDuration = 60;
const PER_HOUR = 20;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (question.length < 3 || question.length > 300) {
    return Response.json({ error: 'Write a question of 3 to 300 characters.' }, { status: 400 });
  }
  try {
    const saved = await savedAnswer(question);
    if (saved) return Response.json(saved);

    const address = request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
    if (!await countVisit(address, PER_HOUR)) {
      return Response.json({ error: `That is ${PER_HOUR} questions this hour. Please come back a bit later.` }, { status: 429 });
    }
    const { passages: _, ...answer } = await answerQuestion(question);
    if (answer.kind !== 'sections') after(() => saveAnswer(question, answer));
    return Response.json(answer);
  } catch (error) {
    console.error('Ask failed:', error);
    return Response.json({ error: 'The catalog search is not answering right now. Please try again in a minute.' }, { status: 502 });
  }
}
