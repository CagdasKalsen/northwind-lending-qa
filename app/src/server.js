// Northwind Lending demo application (system under test).
// Day 1: only health endpoints. Loan, payment and collection APIs come in later days.

const express = require('express');
const { Pool } = require('pg');

const PORT = process.env.PORT || 3000;
const DATABASE_URL = process.env.DATABASE_URL;

const app = express();
app.use(express.json());

const pool = new Pool({ connectionString: DATABASE_URL });

// Liveness: the process is up. Does not check dependencies.
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Readiness: the process can reach its database.
app.get('/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'reachable' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'unreachable', message: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Northwind app listening on port ${PORT}`);
});
