# Code Everest: what is done and what is left

Last updated: 18 December 2026. The work is on the branch `fatma-backend`.

## In short
The site no longer uses fake data. Accounts, lessons, quizzes, progress and the admin pages now work with the `code_everest` database. What is left is mostly setup, review and putting the site online.

## What is done

### 1. Accounts
- Sign up, log in, log out and "Keep me logged in for 30 days"
- Passwords are saved as hashes, and repeated login attempts are limited
- Three roles: student, content author and administrator. The server checks the role on every protected page and request.
- Deactivated accounts are blocked immediately

### 2. Course content
- The Python path is in the database: 19 lessons, 19 quizzes and 3 Boss Fights
- 7 practice challenges: 4 in Python and 3 in JavaScript
- `npm run db:content` fills a new database with all of it

### 3. Learning
- Onboarding with a placement test, and a profile page
- The roadmap shows completed, current and locked steps
- Quiz grades and XP are calculated on the server, so they cannot be changed in the browser

### 4. Playground and progress
- Python and JavaScript really run in the browser. Code that never ends is stopped after 5 seconds.
- Streaks, daily goals, achievements and certificates are saved
- The dashboard and progress pages show real numbers

### 5. Admin
- Dashboard, user accounts and permissions
- Content editor and path order
- Review steps: draft → in review → published, or sent back with a comment
- Activity log and CSV reports

### 6. Database
- 25 new tables were added to the 9 original ones
- The 9 original tables, the 25 test students and the 3 original challenges were not changed
- `database/schema.sql` contains all 34 of these tables
- Three more tables appeared in the database on 18 December and are not part of this work: `student_preferences`, `placement_questions` and `placement_attempts`. They are not in `schema.sql`, and the site does not use them.

### 7. Pages and design
- One shared style for buttons, cards and inputs, and fixes for light mode
- Links checked, and the same wording used on every page
- The About page was removed
- `legal.html` (Terms and Privacy Policy) was added as a draft

### 8. Tests
- 54 unit tests (`npm test`) and 39 API tests (`npm run test:api`) passed
- The full student and admin journeys and all links were checked in a real browser

## What is left to do

### Now
- [ ] Restart the server (`Ctrl+C`, then `npm start`) and open http://localhost:3000, not Live Server
- [ ] Create the first administrator: `npm run create-admin`. There is none in the database yet.
- [ ] Try the site as a student and as an administrator
- [ ] Tell the team that the backend is built and that the shared database has new tables
- [ ] Ask the team who added `student_preferences`, `placement_questions` and `placement_attempts`. Onboarding already saves this in `learner_profiles` and `questions`, so two people may be building the same thing.
- [ ] Another member reviews the code, then it is merged into `main`
- [ ] The team reads and corrects the draft in `legal.html`
- [ ] Remove the two links to `docs/` from `README.md`, or put the folder back
- [ ] Delete files nobody uses: `csstest.html`, `README - instructions lena.md` and `public/pages/users-managment.html`

### Before the site goes online
- [ ] Choose a host for the Node server
- [ ] Set `NODE_ENV=production` and a new long `SESSION_SECRET` there. The site must use HTTPS, or logging in will not work.
- [ ] Use a database user with limited rights, and turn on backups
- [ ] Use a separate database for tests. Today the API tests use the shared one.
- [ ] Run the tests automatically on every pull request

### Features not built yet
- [ ] Real AI tutor and AI review. Today they give ready-made answers. Real ones need an API key and cost money.
- [ ] Password reset by email. Until then, an administrator can set a new password.
- [ ] GitHub and Google login (the buttons are hidden)
- [ ] Learning paths for JavaScript, C++ and HTML & CSS. They show "Coming soon".
- [ ] Running C++ code. It is only a demo in the playground.
- [ ] Notifications and PDF reports
- [ ] A phone menu on the student pages

## Good to know
- **Code results can be faked**, because student code runs in the browser. That is fine for practice, but not for real grades.
- **Authors can only edit drafts.** Only administrators publish.
- **Accounts with learning data cannot be deleted.** Deactivate them instead.
- **`npm run db:schema` only adds missing tables.** To change an existing table, write an `ALTER TABLE` and update `schema.sql` too.
- **Never commit `.env`.**
