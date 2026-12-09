import { Pool, QueryResultRow } from "pg";

// Same database as docker-compose.yml (host port 5433; 5432 is taken by a local PostgreSQL). Override with DATABASE_URL when the database is elsewhere.
const DATABASE_URL =
  process.env.DATABASE_URL || "postgresql://northwind:northwind@localhost:5433/northwind";

const pool = new Pool({ connectionString: DATABASE_URL });

// Always pass values as parameters ($1, $2 ...), never by string concatenation.
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await pool.query<T>(sql, params);
  return result.rows;
}

export async function closePool() {
  await pool.end();
}
