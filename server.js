require('dotenv').config({ quiet: true });

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing in .env. Add a long random value and start again.');
  process.exit(1);
}

const app = require('./src/app');

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Running on http://localhost:${port}`));
