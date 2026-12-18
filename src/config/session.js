const session = require('express-session');

// Stores who is logged in: req.session.user = { id, fullName, role }
module.exports = session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 2 * 60 * 60 * 1000, // 2 hours
  },
});
