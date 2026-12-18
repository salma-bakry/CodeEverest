# Code Everest

## Setup
1. Install Node.js (LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in the database details.
4. Run `npm run db:check`.
5. Run `npm start` and open http://localhost:3000

## Folders
- `public/` frontend (HTML, CSS, JS, assets)
- `src/routes/` URLs
- `src/controllers/` request logic
- `src/models/` database queries
- `src/middleware/` login and role checks
- `database/` schema and sample data
- `tests/` Jest tests

Never commit `.env`.
