const path = require('path');
const express = require('express');
const helmet = require('helmet');
const db = require('./db');
const sessionMiddleware = require('./config/session');
const { securityHeaders } = require('./config/security');
const { pageGuard } = require('./middleware/page_guard');
const { refreshUser, sameAccountOnly, sameOriginOnly } = require('./middleware/auth');
const { apiNotFound, handleErrors } = require('./middleware/errors');

// The app without "listen", so the tests can load it too (server.js starts it)
const app = express();
const PUBLIC = path.join(__dirname, '..', 'public');
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet(securityHeaders));
app.use(express.json({ limit: '200kb' }));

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

// Only the API and the HTML pages need to know who is logged in.
// Styles, scripts and images skip this, so they load without database queries.
const withUser = [sessionMiddleware, refreshUser];
app.use('/api', sameOriginOnly, withUser, sameAccountOnly);
app.use('/pages', withUser);

// Checks protected pages before the static files are sent
app.use(pageGuard);
app.use(express.static(PUBLIC));
// Browsers ask for this address on their own
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(PUBLIC, 'favicon.svg')));

app.use('/api/auth', require('./routes/auth_routes'));
app.use('/api/profile', require('./routes/profile_routes'));
app.use('/api/learning', require('./routes/learning_routes'));
app.use('/api/roadmap', require('./routes/roadmap_routes'));
app.use('/api/playground', require('./routes/playground_routes'));
app.use('/api/progress', require('./routes/progress_routes'));
app.use('/api/admin', require('./routes/admin_routes'));
app.use('/api/content', require('./routes/content_routes'));

app.use('/api', apiNotFound);
app.use(handleErrors);

module.exports = app;
