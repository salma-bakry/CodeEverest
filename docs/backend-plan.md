# Code Everest backend

What is built, how it works, and what is left. Table details are in [db-diagram.md](db-diagram.md). Setup is in the [README](../README.md).

> **Status, 18 December 2026:** Parts 1 to 6 are built on the branch `fatmam`. They are **not merged into `main`** yet, and another member has not reviewed them.

## What works

| Part | What you can do |
|---|---|
| 1. Accounts | Sign up, log in, log out, stay logged in for 30 days. Every page and API checks the role. |
| 2. Content | The Python path (19 lessons, quizzes, challenges and Boss Fights) comes from the database. |
| 3. Learning | Onboarding with a placement test, profile, roadmap, lessons and quizzes. XP and grades are calculated on the server. |
| 4. Practice | Python and JavaScript really run in the browser. Progress, streak, daily goals, achievements and certificates are saved. |
| 5. Admin | Dashboard, users, permissions, content editor, path order, review queue, activity and CSV reports. |
| 6. Finish | Security headers, API tests, browser checks and these documents. |

## Decisions

| Question | Decision |
|---|---|
| Account status | Active or inactive (`users.is_active`). "Pending" and "Suspended" were removed from the admin pages. |
| Review steps | `draft` → `in_review` → `published`. Content that is sent back becomes a draft with a comment. |
| Who publishes | Only administrators. Content authors write and submit, and can only edit drafts. |
| Boss Fights | Rows in `challenges` with `kind = 'boss_fight'`. They open in the playground. |
| Running student code | In the student's browser, in a separate worker that is stopped after 5 seconds. Never on our server. |
| C++ | Stays a demo in the playground: it shows the text of the `cout` lines. |
| Languages without a path | Show "Coming soon". |

**Remember:** the results of code tests come from the browser, so a student could fake them. That is fine for practice, but not for real grades. Quiz answers are checked on the server.

## Rules for everyone

**Code structure:** route → controller → model
- `routes/` contains only URLs and middleware.
- `controllers/` checks the input and sends the response.
- `models/` is the only place with SQL.

**API**
- Every URL starts with `/api`.
- Errors look like `{ "message": "Text for the user" }`, or `{ "errors": { "email": "…" } }` for form fields.
- Status codes: 200 OK, 201 created, 400 bad input, 401 not logged in, 403 not allowed, 404 not found, 409 not possible now, 429 too many tries, 500 our mistake.
- Pages call the API with `api.get`, `api.post`, `api.put` and `api.del` from `public/js/api.js`.

**Security**
- Use `?` placeholders in SQL. Never join user text into a query.
- Get the user from `req.session.user`, never from an id sent by the browser.
- Protect new routes with `requireLogin`, `requireRole` or `requirePermission`. Hiding a button is not protection.
- Never send `password_hash`, or a quiz answer before the student has answered.
- Escape user text with `api.escapeHtml` before putting it in `innerHTML`.
- Never commit `.env`.

**Shared database**
- Everyone uses the same database, so tell the group before changing a table.
- `npm run db:schema` only adds missing tables. A change to an existing table needs its own `ALTER TABLE`, and the same change in `schema.sql` and `db-diagram.md`.

**Git**
- One branch per feature, one pull request, one review by another member.
- Tell the group before changing `schema.sql`, `src/app.js`, `api.js` or `common.js`, because everyone uses them.

## API

### Accounts and profile
| Method | URL | What it does |
|---|---|---|
| GET | `/api/health` | Is the database connected? |
| POST | `/api/auth/register` | Create a student account and log in |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Who is logged in, with XP, streak and permissions |
| GET / PUT | `/api/profile` | Read or update the profile |
| GET / POST | `/api/profile/placement` | Placement questions, and the result |
| POST | `/api/profile/onboarding` | Save the choices and start the path |

### Learning
| Method | URL | What it does |
|---|---|---|
| GET | `/api/roadmap` | The roadmap stops and their state |
| GET | `/api/learning/path` | All lessons of my path, with my progress |
| GET | `/api/learning/lessons/:id` | One lesson |
| POST | `/api/learning/lessons/:id/task` | Check the "Your turn" code |
| POST | `/api/learning/lessons/:id/complete` | Finish a lesson that has no quiz |
| POST | `/api/learning/quizzes` | Start a quiz (questions without answers) |
| POST | `/api/learning/quizzes/:id/answers` | Send one answer, get right or wrong |
| POST | `/api/learning/quizzes/:id/finish` | Save the grade and give XP |
| POST | `/api/learning/reset` | Start the path again |
| GET | `/api/playground/challenges` | Challenges with tests and hints |
| POST | `/api/playground/challenges/:id/submissions` | Save a solution |
| GET | `/api/progress` | Everything for the dashboard and progress pages |
| GET | `/api/progress/goals` | The daily goals of today |
| PUT | `/api/progress/goals/:id` | Tick or untick a daily goal |

### Content (authors and administrators)
`:type` is `path`, `lesson`, `quiz`, `challenge` or `boss_fight`.

| Method | URL | What it does |
|---|---|---|
| GET | `/api/content/overview`, `/items`, `/decisions`, `/options` | Numbers, full list, review history, choices for the editor |
| GET / POST | `/api/content/:type` | List or create |
| GET / PUT / DELETE | `/api/content/:type/:id` | Read, change or delete |
| PUT | `/api/content/:type/:id/status` | Submit, publish, send back or unpublish |
| PUT | `/api/content/path/:id/steps` | Save the order of a path |

### Administrators only
| Method | URL | What it does |
|---|---|---|
| GET / POST | `/api/admin/users` | List or create accounts |
| PUT / DELETE | `/api/admin/users/:id` | Change or delete an account |
| PUT | `/api/admin/users/:id/status`, `/role` | Activate, deactivate or change the role |
| POST | `/api/admin/users/:id/reset-password` | Set a new password and end the user's sessions |
| GET / PUT | `/api/admin/permissions` | Read or change the permissions |
| GET | `/api/admin/dashboard`, `/stats`, `/activity` | Numbers and the activity log |
| GET / POST | `/api/admin/reports` | List or create a report |
| GET | `/api/admin/reports/:id/download`, `/reports/export.csv` | Download a CSV file |

## Rules that may surprise you
- An account with learning data cannot be deleted. Deactivate it instead.
- Administrators cannot deactivate or delete their own account, and the last active administrator cannot be given another role.
- A quiz needs at least 5 questions before it can be submitted.
- Only drafts that were never published can be deleted.
- A roadmap has at most 11 stops and the summit.
- A new lesson becomes the last step of its path.

## What is left

**Before merging**
- [ ] Another member reviews the code
- [ ] Create the first administrator (`npm run create-admin`)
- [ ] The team reads the draft Terms and Privacy Policy in `legal.html`
- [ ] Delete files nobody uses: `README - instructions lena.md`, `csstest.html` and the empty `public/pages/users-managment.html`

**Before going online**
- [ ] Choose a host for the Node server
- [ ] Set `NODE_ENV=production` there (it turns on secure cookies, so the site must use HTTPS) and a new long `SESSION_SECRET`
- [ ] Use a database user with limited rights, and turn on backups
- [ ] Use a separate database for tests
- [ ] Run the tests on every pull request (GitHub Actions)

**Extras, if there is time**
- [ ] Real AI tutor. Today the tutor and the "AI review" give ready-made answers. A real one needs an API key and costs money per message.
- [ ] Password reset by email. Until then, an administrator can set a new password.
- [ ] GitHub and Google login (the buttons are hidden)
- [ ] Paths for JavaScript, C++ and HTML & CSS. They can be written in the admin editor.
- [ ] Running C++ (needs a separate sandbox service)
- [ ] Notifications and PDF reports
- [ ] A phone menu on the student pages
