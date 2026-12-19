# Code Everest

An AI-supported, self-learning programming platform. Students follow a guided roadmap, read lessons, take quizzes, solve coding challenges in a playground, and track their progress with XP and levels. Administrators and content authors manage users and course content.

Currently the course content is a Python learning path.

## Features

- **Students:** onboarding, personal roadmap, lessons, quizzes, coding playground, progress dashboard (XP and levels), profile
- **Administrators:** user management, content management and content editor, CSV export
- **Content authors:** limited access to content management and the content editor
- **Roles and permissions:** login, role and permission checks on every protected route

## Tech stack

- **Frontend:** HTML, CSS, JavaScript (in `public/`)
- **Backend:** Node.js, Express
- **Database:** MongoDB
- **Tests:** Jest

## Getting started

### Requirements

- Node.js (LTS)
- Access to the project database (a shared one, or your own empty one)

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in the database details. `SESSION_SECRET` must be a long random string.
3. Check the database connection:
   ```bash
   npm run db:check
   ```
4. Start the site:
   ```bash
   npm start
   ```
5. Open http://localhost:3000

> Use `npm start`, not Live Server. Live Server only serves the static pages, so logging in and saving won't work.

### New, empty database only

The shared database already contains all of this. Skip this section if you use it.

| Command | What it does |
|---|---|
| `npm run db:schema` | Creates the tables. Only adds missing tables, never changes existing ones |
| `npm run db:seed` | Adds the roles, the languages and test students |
| `npm run db:content` | Adds the Python path, quizzes, challenges and permissions. Safe to run again, it doesn't create duplicates |

### First administrator

Run this in your own terminal:

```bash
npm run create-admin
```

It asks for a name, an email and a password. The password is hidden while you type and only its hash is saved. Everyone who signs up on the site becomes a student.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Starts the site |
| `npm test` | Quick tests, no database needed |
| `npm run test:api` | API tests. They use the database in `.env` and create accounts named `ce-autotest-…`, which they delete afterwards |
| `npm run create-admin` | Creates an administrator |
| `npm run db:check` | Tests the database connection |

## Project structure

```
public/            Frontend (HTML, CSS, JS, assets)
src/
  app.js           Express app, started by server.js
  routes/          URLs
  controllers/     Request logic
  models/          Database queries
  services/        Rules and helpers (XP, levels, review steps, CSV)
  validators/      Input checks
  middleware/      Login, role and permission checks
database/          Schema, sample data and course content
tests/             Jest tests
docs/              Backend plan and database diagram
```

More details:

- [Backend plan](docs/backend-plan.md)
- [Database diagram](docs/db-diagram.md)

## Security notes

- Never commit `.env`.
- Passwords are stored as hashes only.
- Keep `SESSION_SECRET` long and random, and different for each environment.
