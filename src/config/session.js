const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const db = require('../db');
const { shortCache } = require('../services/short_cache.service');

const SESSION_HOURS = 12;           // normal login
const REMEMBER_DAYS = 30;           // "Keep me logged in for 30 days"
const HOUR = 60 * 60 * 1000;

// Logins are kept in the `sessions` table, so restarting the server does not log people out
const store = new MySQLStore(
  { createDatabaseTable: false, disableTouch: true, checkExpirationInterval: HOUR, expiration: SESSION_HOURS * HOUR },
  db
);

// Remembers logins for a few seconds (see short_cache.service.js).
// They are kept as text, because express-session changes the object it gets.
const logins = shortCache();
const database = { get: store.get.bind(store), set: store.set.bind(store), destroy: store.destroy.bind(store) };
store.get = (sid, done) => {
  logins.through(sid, () => new Promise((resolve, reject) => {
    database.get(sid, (error, data) => (error ? reject(error) : resolve(data ? JSON.stringify(data) : null)));
  })).then((text) => setImmediate(done, null, text ? JSON.parse(text) : undefined), (error) => setImmediate(done, error));
};
store.set = (sid, data, done) => { logins.forget(sid); database.set(sid, data, done); };
store.destroy = (sid, done) => { logins.forget(sid); database.destroy(sid, done); };
// After the logins of one account were deleted from the table
store.forgetUser = (userId) => logins.forgetWhere((text) => JSON.parse(text).user?.id === userId);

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
