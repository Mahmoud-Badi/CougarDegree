import { createHmac } from 'node:crypto';
import { db } from '../db';
import type { Answer } from './answer';

const QUESTIONS_PER_HOUR = 20;

const key = (question: string) => question.toLowerCase().replace(/\s+/g, ' ').replace(/[?.! ]+$/, '').trim();

export async function savedAnswer(question: string): Promise<Answer | null> {
  const { rows } = await db.query('SELECT answer FROM answers WHERE question = $1', [key(question)]);
  return rows[0]?.answer ?? null;
}

export async function saveAnswer(question: string, answer: Answer): Promise<void> {
  await db.query('INSERT INTO answers (question, answer) VALUES ($1, $2) ON CONFLICT DO NOTHING', [key(question), answer]);
}

/** Counts a question. False once a visitor has asked too many this hour. */
export async function countQuestion(address: string): Promise<boolean> {
  // keyed hash, so the table never holds an address
  const visitor = createHmac('sha256', process.env.DATABASE_URL!).update(address).digest('hex').slice(0, 24);
  const { rows } = await db.query(
    `INSERT INTO usage (visitor, hour) VALUES ($1, date_trunc('hour', now()))
     ON CONFLICT (visitor, hour) DO UPDATE SET count = usage.count + 1 RETURNING count`, [visitor]);
  if (rows[0].count === 1) await db.query("DELETE FROM usage WHERE hour < now() - interval '1 day'");
  return rows[0].count <= QUESTIONS_PER_HOUR;
}
