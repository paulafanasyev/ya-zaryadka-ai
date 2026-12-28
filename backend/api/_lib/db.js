'use strict';
const { Pool } = require('pg');
let pool;
function getPool() {
  if (process.env.YZ_DATA_REGION !== 'ru' || process.env.YZ_DATA_LOCATION_CONFIRMED !== 'true') {
    const error = new Error('ru_data_region_not_confirmed');
    error.statusCode = 503;
    throw error;
  }
  if (!process.env.DATABASE_URL) {
    const error = new Error('database_not_configured');
    error.statusCode = 503;
    throw error;
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX) || 8,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 5000,
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: true } : false
    });
  }
  return pool;
}
async function query(statement, params = []) {
  const result = await getPool().query(statement, params);
  return result.rows;
}
module.exports = { query, getPool };
