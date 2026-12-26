const { Pool } = require('pg');
const { attachDatabasePool } = require('@vercel/functions');

// One shared pool of reusable connections to Neon Postgres
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', (error) => console.error('Idle database connection error:', error.message));
attachDatabasePool(pool); // on Vercel, closes idle connections before the function is paused

module.exports = pool;
