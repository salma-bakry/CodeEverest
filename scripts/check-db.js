const db = require('../src/db');

db.query('SELECT DATABASE() AS name')
  .then(([rows]) => console.log('Connected to database:', rows[0].name))
  .catch((error) => {
    console.error('Connection failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
