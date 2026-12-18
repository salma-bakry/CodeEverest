require('dotenv').config({ quiet: true });

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing in .env. Add a long random value and start again.');
  process.exit(1);
}

const app = require('./src/app');
const db = require('./src/db');

const port = process.env.PORT || 3000;
db.warmUp().catch((error) => console.error('The database could not be reached:', error.message));
app.listen(port, () => console.log(`Running on http://localhost:${port}`));
