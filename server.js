require('dotenv').config();
const path = require('path');
const express = require('express');
const db = require('./src/db');
const sessionMiddleware = require('./src/config/session');
const { pageGuard } = require('./src/middleware/page_guard');
const adminRoutes = require('./src/routes/admin_routes');
const contentRoutes = require('./src/routes/content_routes');

const app = express();
app.use(express.json());
app.use(sessionMiddleware);

// Checks protected pages before the static files are sent
app.use(pageGuard);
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

app.use('/api/admin', adminRoutes);
app.use('/api/content', contentRoutes);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Running on http://localhost:${port}`));
