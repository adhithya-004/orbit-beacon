const { Pool } = require('pg');
const { createClient } = require('redis');

async function check() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  const redis = createClient({
    url: process.env.REDIS_URL
  });

  try {
    await pool.query('SELECT 1');
    await redis.connect();
    const response = await redis.ping();

    if (response !== 'PONG') {
      throw new Error('Redis ping failed');
    }
  } catch (error) {
    console.error('Worker health check failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
    if (redis.isOpen) await redis.quit();
  }
}

check();
