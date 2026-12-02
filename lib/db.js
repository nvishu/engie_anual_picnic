'use strict';

const { Pool } = require('pg');

/*
 * Neon / Vercel Postgres integrations add one or more of these.
 * DATABASE_URL (pooled) is preferred for serverless functions.
 */
function connectionString() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    ''
  );
}

class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('No database connection string found (DATABASE_URL).');
    this.name = 'DatabaseNotConfiguredError';
    this.code = 'DB_NOT_CONFIGURED';
  }
}

let pool;
let schemaReady;

function getPool() {
  const url = connectionString();
  if (!url) throw new DatabaseNotConfiguredError();

  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: 1,                        // one connection per warm function instance
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000
    });
    pool.on('error', err => console.error('PostgreSQL pool error:', err.message));
  }
  return pool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS picnic_registrations (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  emp_id      VARCHAR(40)  NOT NULL,
  full_name   VARCHAR(120) NOT NULL,
  mobile      VARCHAR(10)  NOT NULL,
  gender      VARCHAR(40)  NOT NULL,
  route       VARCHAR(80)  NOT NULL,
  pickup      VARCHAR(160) NOT NULL,
  food        VARCHAR(40)  NOT NULL,
  shift       VARCHAR(80)  NOT NULL,
  travel_days VARCHAR(80)  NOT NULL,
  CONSTRAINT picnic_emp_id_not_empty CHECK (length(trim(emp_id)) > 0),
  CONSTRAINT picnic_mobile_format    CHECK (mobile ~ '^[6-9][0-9]{9}$')
);
CREATE UNIQUE INDEX IF NOT EXISTS picnic_unique_employee_id
  ON picnic_registrations (lower(emp_id));
`;

/*
 * Creates the table on first use, so there is no manual SQL step.
 * Safe to call on every request: it runs once per warm instance.
 */
async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getPool();
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await db.query(SCHEMA_SQL);
          return;
        } catch (err) {
          // Two cold starts creating the table at the same moment can collide.
          const raceCondition = ['23505', '42P07', '42710'].includes(err.code);
          if (!raceCondition || attempt === 3) throw err;
          await new Promise(resolve => setTimeout(resolve, 150 * attempt));
        }
      }
    })().catch(err => {
      schemaReady = undefined;   // try again on the next request
      throw err;
    });
  }
  return schemaReady;
}

async function query(text, params) {
  await ensureSchema();
  return getPool().query(text, params);
}

module.exports = { query, ensureSchema, DatabaseNotConfiguredError };
