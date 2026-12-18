# Code Everest

## Setup
1. Install Node.js (LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in the database details. `SESSION_SECRET` must be a long random text.
4. Run `npm run db:check`.
5. Run `npm start` and open http://localhost:3000

Use `npm start`, not Live Server. Live Server only shows the pages, so logging in and saving do not work there.

### Only for a new, empty database
The shared database already has all of this.
1. `npm run db:schema` creates the tables. It only adds missing tables and never changes an existing one.
2. `npm run db:seed` adds the roles, the languages and test students.
3. `npm run db:content` adds the Python path, quizzes, challenges and permissions. Running it again does not make duplicates.

### The first administrator
Run `npm run create-admin` in your own terminal. It asks for a name, an email and a password. The password is hidden while you type, and only its hash is saved. Everyone who signs up on the site is a student.

## Commands
| Command | What it does |
|---|---|
| `npm start` | Starts the site |
| `npm test` | Quick tests, without the database |
| `npm run test:api` | API tests. They use the database in `.env`, with accounts named `ce-autotest-…` that they delete afterwards |
| `npm run create-admin` | Creates an administrator |
| `npm run db:check` | Tests the database connection |

## Folders
- `public/` frontend (HTML, CSS, JS, assets)
- `src/app.js` the Express app, started by `server.js`
- `src/routes/` URLs
- `src/controllers/` request logic
- `src/models/` database queries
- `src/services/` rules and helpers (XP, levels, review steps, CSV)
- `src/validators/` input checks
- `src/middleware/` login, role and permission checks
- `database/` schema, sample data and the course content
- `tests/` Jest tests
- `docs/` [backend plan](docs/backend-plan.md) and [database diagram](docs/db-diagram.md)

Never commit `.env`.
