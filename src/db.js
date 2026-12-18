require('dotenv').config();
const mysql = require('mysql2/promise');

// One shared connection pool for the whole app
module.exports = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: { minVersion: 'TLSv1.2' },
  enableKeepAlive: true,
});
