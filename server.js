require('dotenv').config();
const path = require('path');
const express = require('express');
const db = require('./src/db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Quick check that the server can reach the database
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ server: 'ok', database: 'ok' });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ server: 'ok', database: 'unreachable' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Running on http://localhost:${port}`));
