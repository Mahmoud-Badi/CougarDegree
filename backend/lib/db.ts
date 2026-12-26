import { Pool } from 'pg';
import { attachDatabasePool } from '@vercel/functions';

// One shared pool of reusable connections to Neon Postgres
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('sslmode', 'verify-full');

export const db = new Pool({ connectionString: url.toString() });
db.on('error', error => console.error('Idle database connection error:', error.message));
attachDatabasePool(db); // on Vercel, closes idle connections before the function is paused
