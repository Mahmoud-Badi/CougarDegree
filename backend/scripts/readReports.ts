// Prints what students reported, newest first. Run with: npm run reports
import { Client } from 'pg';

const db = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await db.connect();
const { rows } = await db.query('SELECT page, message, created_at FROM reports ORDER BY created_at DESC LIMIT 100');
for (const { page, message, created_at } of rows) console.log(`${created_at.toISOString().slice(0, 16).replace('T', ' ')}  ${page ?? 'no page'}\n  ${message.replace(/\n/g, '\n  ')}\n`);
console.log(`${rows.length} reports`);
await db.end();
