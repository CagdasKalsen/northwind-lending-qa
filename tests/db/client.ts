import { Pool, QueryResultRow } from "pg";

// Same database as docker-compose.yml (host port 5433; 5432 is taken by a local PostgreSQL). Override with DATABASE_URL when the database is elsewhere.
const DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://northwind:northwind@localhost:5433/northwind";

// One pool per worker process. Playwright reuses a worker for several spec files, so the pool
// can be closed by one file's afterAll and needed again by the next. Create it on demand.
let pool: Pool | undefined;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: DATABASE_URL });
  }
  return pool;
}

// Always pass values as parameters ($1, $2 ...), never by string concatenation.
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(sql, params);
  return result.rows;
}

export async function closePool() {
  if (pool) {
    const current = pool;
    pool = undefined;
    await current.end();
  }
}
