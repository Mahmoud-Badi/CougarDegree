import { countVisit } from '@/lib/catalog/limits';
import { db } from '@/lib/db';

const PER_HOUR = 5;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const page = typeof body?.page === 'string' ? body.page.trim().slice(0, 200) : '';
  if (message.length < 5 || message.length > 2000) {
    return Response.json({ error: 'Write between 5 and 2,000 characters.' }, { status: 400 });
  }
  try {
    const address = request.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
    if (!await countVisit(`report ${address}`, PER_HOUR)) {
      return Response.json({ error: 'That is a lot of reports in one hour. Please send the next one later.' }, { status: 429 });
    }
    await db.query('INSERT INTO reports (page, message) VALUES ($1, $2)', [page || null, message]);
    return Response.json({ sent: true });
  } catch (error) {
    console.error('Report failed:', error);
    return Response.json({ error: 'It could not be saved right now. Please try again in a minute.' }, { status: 502 });
  }
}
