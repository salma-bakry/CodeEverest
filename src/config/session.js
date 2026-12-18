const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const db = require('../db');

const SESSION_HOURS = 12;           // normal login
const REMEMBER_DAYS = 30;           // "Keep me logged in for 30 days"
const HOUR = 60 * 60 * 1000;

// Logins are kept in the `sessions` table, so restarting the server does not log people out
const store = new MySQLStore(
  { createDatabaseTable: false, disableTouch: true, checkExpirationInterval: HOUR, expiration: SESSION_HOURS * HOUR },
  db
);

// Stores who is logged in: req.session.user = { id, fullName, role }
module.exports = session({
  name: 'ce.sid',
  secret: process.env.SESSION_SECRET,
  store,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_HOURS * HOUR,
  },
});
module.exports.store = store;
module.exports.REMEMBER_MS = REMEMBER_DAYS * 24 * HOUR;
