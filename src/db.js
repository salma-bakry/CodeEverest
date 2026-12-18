require('dotenv').config({ quiet: true });
const mysql = require('mysql2/promise');

// One shared connection pool for the whole app
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: { minVersion: 'TLSv1.2' },
  enableKeepAlive: true,
  timezone: 'Z',          // the database keeps times in UTC
  dateStrings: ['DATE'],  // plain days stay text such as "2026-01-31"
});

// Transactions wait for each other with "SELECT ... FOR UPDATE". With READ COMMITTED they then see
// what the other one saved. By default TiDB would show the data as it was before waiting.
pool.on('connection', (connection) => connection.query('SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED'));

// Opening a connection takes about half a second, so the first visitor should not have to wait for it
const START_CONNECTIONS = 5;
pool.warmUp = async () => {
  const open = await Promise.all(Array.from({ length: START_CONNECTIONS }, () => pool.getConnection()));
  open.forEach((connection) => connection.release());
};

module.exports = pool;
