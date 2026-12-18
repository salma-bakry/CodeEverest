# CSS cleanup checklist

Goal: one shared CSS base that follows lesson, login, signup and aboutUs.
"Your check" is ticked only after the pages have been looked at and confirmed.

## Steps

### Step 1: Admin tokens and tables
- [x] Edits done (`variables.css`, `components.css`, `admin.css`)
- [x] Automatic before/after check
- [x] Your check: table rows and hover, status colors, the add/edit user window, the sidebar at phone width. Quick look at playground and onboarding.

move `--c-info`, `--c-gold`, `--c-success` and a new overlay token to variables.css. Move the table, `.status` and modal styles to components.css. Keep the blue palette in one labelled block in admin.css.
**Result:** no style differences on the admin pages or the other pages that use the shared files (desktop, phone, row hover, user window, phone sidebar).


### Extra A: Light mode fixes (requested)
- [x] Edits done (`variables.css`, `login.css`, `playground.css`, `admin.css`, `roadmap.css`, `dashboard.css`, `extras.css`, `progress.css`, `quiz.html`, 8 admin pages)
- [x] Automatic before/after check
- [x] Your check: light mode on dashboard, playground, progress, roadmap, login/signup at phone width, and all admin pages

Readable amber, playground code colors, the login/signup mobile logo, and light mode for admin.
**Result:** dark mode unchanged, except the login/signup phone logo, which is now bright green. Admin pages have a theme button, use the saved theme and load `common.js`. `--c-amber` is for text; `--c-amber-bright` is for decoration.

**Left over:** two quiz icons set amber inside JavaScript.


### Extra B: One button, card and input size (requested)
- [x] Edits done (`components.css`, `admin.css`, `dashboard.css`, `progress.css`, `onboarding.css`, `playground.css`, `lesson.css`, `quiz.html`)
- [x] Automatic before/after check
- [x] Your check: buttons, forms and cards on every page, desktop and phone width

Buttons and inputs use the login sizes. Login has no card, so cards use the About page size.
**Result:** buttons 40px (large 48px, icon 36px), inputs and dropdowns 44px, cards 24px padding and 16px corners. No new overflow or clipped text on desktop or phone.

**Left over:** "Run in Sandbox" on lesson is still 30px (set inside JavaScript). The small path and team cards on the About page keep their own padding. Login/signup social buttons stay 44px, as designed there.


### Step 2: Admin forms and panels
- [x] Edits done (`components.css`, `admin.css`)
- [x] Automatic before/after check
- [x] Your check: the editor form and its error state, the report form, path steps, dashboard cards and chart.

move `.field`, `.form-grid`, `.textarea`, `.icon-tile` and `.notice` to components.css. `.select`, `.toast`, `.step`, `.stat-*` and `.code-block` stay for now because other pages use those names.
**Result:** form fields, text areas, icon tiles and notices now live in `components.css`. `.select`, `.toast`, `.step`, `.stat-*` and `.code-block` stay in `admin.css` for now.

### Step 3: Quiz, move inline CSS out
- [x] Edits done (`quiz.html`; new `quiz.css`)
- [x] Automatic before/after check
- [x] Your check: setup, loading, question, right/wrong answer and results screens, in both themes.

move the style block unchanged, then remove rules that nothing uses.
**Result:** the inline block is gone from `quiz.html`. `quiz.css` has about 420 lines instead of 577; the removed rules were unused leftovers from the lesson page. No differences on any quiz screen.

### Step 4: Quiz and lesson share one file
- [x] Edits done (`quiz.html`, `lesson.html`, `quiz.css`, `lesson.css`, `variables.css`; new `workspace.css`)
- [x] Automatic before/after check
- [x] Your check: lesson and quiz side by side: sidebar open/closed, search, split drag, focus mode, AI tab, phone width, both themes.

add the reference token names to variables.css as aliases. Move the matching sidebar and pane rules to workspace.css. Link the three shared files in quiz.
**Result:** 88 shared rules now live in `workspace.css`, and the quiz loads the three shared files. The quiz's `.spot` is now `.mouse-light`, because `global.css` uses `.spot` for something else. No visible differences on lesson or quiz.

### Step 5: Dashboard, roadmap and extras.css
- [x] Edits done (`dashboard.html`, `roadmap.html`, `lesson.html`, `dashboard.css`, `components.css`; delete `extras.css`)
- [x] Automatic before/after check
- [ ] Your check: every dashboard card, ticking a goal, the account menu on all three pages, roadmap nodes and footer.

merge the dashboard widgets into dashboard.css. Move the account menu, level badge and flat footer to components.css.
**Result:** `extras.css` is gone. The account menu, level badge and flat footer are in `components.css`; the dashboard widgets are in `dashboard.css`. No visible differences on dashboard, roadmap, lesson or the other pages checked.

### Step 6: Onboarding and profile
- [ ] Edits done (`onboarding.css`, `profile.css`, `dashboard.css`, `global.css`, `components.css`, and class names in `onboarding.html` / `dashboard.html` for the shared background)
- [ ] Automatic before/after check
- [ ] Your check: all five onboarding steps, chip selection, phone width; profile edit and the "Saved" message.

share the selected-chip style, chip rows and aurora background.

### Step 7: Playground and progress
- [ ] Edits done (`playground.css`, `progress.css`, `admin.css`, `components.css`, `variables.css`)
- [ ] Automatic before/after check
- [ ] Your check: playground dropdowns, editor alignment, run and chat; progress bars and chart; admin dropdowns.

share `.select`, `.window-dots`, `.btn-block` and `.card-head`, and replace raw sizes with exact-match tokens.

### Step 8: Login and signup
- [ ] Edits done (`login.html`, `signup.html`, `forgot-password.html`, `login.css`, `signup.css`, `global.css`, `components.css`)
- [ ] Automatic before/after check
- [ ] Your check: both pages in both themes, empty submit errors, show password, strength meter, social hover, a short window and phone width.

fix the broken quote, remove both inline blocks from signup, and keep only signup's real differences in signup.css. Link the three shared files. Rename clashing classes (`.center`, `.spot`, `.row`).

### Step 9: Home page (former About)
- [ ] Edits done (`index.html`, `global.css`, `components.css`; new `home.css`)
- [ ] Automatic before/after check
- [ ] Your check: full scroll in both themes, trail animation, team cards, phone width.

move the inline CSS to home.css, link the shared files, remove duplicates, and rename clashing classes (`.wrap`, `.grid`, `.panel`, `.nav`, `.spot`).

## Still optional (changes the look)
- [ ] Switch the admin accent from blue to the reference green

## Links and wording (extra request)
- [x] Edits done (all pages; new `forgot-password.html` and `legal.html`)
- [x] Automatic check: every link on every page, plus the main click journeys
- [ ] Your check
- [ ] Review the draft text in `legal.html` (Terms and Privacy Policy)

Wording used everywhere: "Code Everest", "Log in" / "Log out", "AI tutor", American spelling, page titles as "Page · Code Everest".

## Other problems found (not CSS)
- [x] dashboard and roadmap loaded `js/level-badge.js`; they now load `js/levelBadge.js`
- [x] Broken links to `codeeverest.html` (login, signup, quiz)
- [x] Broken links to `about.html` (dashboard, roadmap): now go to the team section on the home page
- [x] Quiz links to `codeeverest-dashboard.html`: now open the right lesson
- [x] The lesson page's account menu and "Log out" now work
- [ ] On phones and small tablets (under 1024px) the student pages have no menu, because the top navigation is hidden
- [ ] No backend yet: log in, sign up, GitHub/Google and password reset are demos
- [ ] `csstest.html` links to CSS paths that do not exist
- [ ] `users-managment.html` is empty and misspelled

---

## Audit (before any changes)

Note: on 2026-12-18 the About page became the home page (`index.html`), and the old landing page was removed with `landing.css` and `landing.js`. In this audit, "aboutUs" means today's `index.html`, and "index" or "landing" means the removed page.

### 1. Duplicated styles

| What | Repeated in | Best version | Move to |
|---|---|---|---|
| Buttons (`.btn`, `-primary`, `-secondary`, `-icon`, `-lg`) | components, lesson, login; inline in signup, aboutUs, quiz (`-icon` also in admin) | login.css (has block, icon, large and shine) | components.css |
| Shine effect (`.shine` / `.btn-shine`) | global, lesson, login; inline in aboutUs, signup, quiz; also `#nextBtn` in onboarding | global.css `.shine` | global.css |
| Cards (`.card`) | components; inline in aboutUs, quiz | aboutUs (hover glow) | components.css |
| `.stat-card`, `-value`, `-label` | admin, dashboard, extras, progress | No reference version; four different designs | Keep per page, share only the base |
| Forms (`.input`, `.field`, `.label`, errors) | components, lesson, login, admin; inline in signup, quiz | login.css (focus ring and invalid state) | components.css |
| `.select` | admin, playground | playground (custom arrow) | components.css |
| Header (`.site-header`, `.nav`) | components; inline in aboutUs; quiz has its own `.top` | lesson.html (shared header plus a few overrides) | Already in components.css |
| Lesson sidebar and panes (`.side*`, `.unit`, `.les`, `.pane*`, `.search`) | lesson, quiz inline: **208 identical selectors**, 14 that differ | lesson.css | New `workspace.css` |
| Admin sidebar | admin.css only | No duplicate | Stays |
| Tables | admin.css only | No duplicate, but reusable | components.css |
| Badges, chips, `.toast`, `.code-block`, `.window-dots`, chat bubbles | 4 to 6 places each | login.css / lesson.css | components.css |
| Aurora text, glow, mouse light, reset, `.icon`, `.eyebrow` | lesson, login; inline in aboutUs, signup, quiz (mouse light not in lesson) | login.css | global.css |
| Sign-in/up layout (`.auth*`, `.divider`, `.social`) | login, signup, signup inline (three copies) | login.css | Stays in login.css |
| Dashboard widgets (`.ring`, `.goal`, `.day`, `.achievement`, `.rec-*`) | extras, dashboard | dashboard.css (it already wins) | dashboard.css |
| Aurora page background | dashboard, onboarding | aboutUs `.aurora-band` | global.css helper class |

### 2. Stylesheet loading

| Pages | Status |
|---|---|
| login | Only `login.css` plus Google Fonts |
| signup | Only `signup.css` (which imports `login.css`) plus two inline blocks |
| aboutUs, quiz | No project stylesheet at all; everything is inline |
| dashboard, roadmap, lesson | Correct order; `extras.css` sits between components and the page file. On dashboard most of it is overridden. |
| 8 admin pages, index, onboarding, playground, profile, progress | Correct |
| `csstest.html` (project root) | Links to `css/...`, which does not exist there, so it is unstyled |
| `users-managment.html` | Empty file with a misspelled name |

### 3. Hardcoded values and dark mode

**Colors**
- lesson, login, signup, aboutUs and quiz use a second set of token names (`--c-bg`, `--c-brand`, `--c-text`...). The values match `variables.css` under other names.
- Aurora and seam colors (`#34d399`, `#6ee7a8`, `#a3e635`, `#047857`...) are repeated in lesson, login, aboutUs, signup and quiz.
- `#e5484d` (wrong answer) and `#f59e0b` (amber) are hardcoded in lesson/quiz. Amber already exists as `--c-amber`.
- playground's `--tok-info` equals admin's `--c-info`. Its select arrow is a fixed `#899B90`.
- `admin.css` uses two fixed black overlays.

**Fonts, spacing, radii**
- login, signup, aboutUs, lesson and quiz use raw `rem` values (189 in lesson.css, 70 in login.css).
- Raw font sizes: playground (13px, 14px), dashboard (28px, 48px), progress (28px, 32px), onboarding (13px, 15px).
- Raw radii: `5px` in global and playground, `8px 8px 4px 4px` in admin.
- **Name clash:** lesson.css and login.css redefine `--fs-xs`, `--fs-sm`, `--t-fast`, `--t-base` and `--shadow-lg` with different values. `--fs-xs` is 12px there and 10px in `variables.css`.

**Dark and light mode**
- Admin pages are always dark: they ignore the saved theme and have no toggle. `admin.css` also sets its blue colors on plain `:root`, so in light mode the shared green would win.
- `--c-amber` has no light value, so amber text is hard to read on white (dashboard, playground, progress).
- playground's function-name color is too pale in light mode.
- The login/signup mobile logo is fixed dark green, which is dim on the dark background.
- index, onboarding and profile declare `color-scheme: dark` in a meta tag even when light is saved. Onboarding and profile have no toggle.

### 4. Inline styles

| Page | `<style>` blocks | `style=""` attributes |
|---|---|---|
| login | none | 3 |
| signup | 2 (about 195 lines, nearly all copies of login.css) | 2 |
| aboutUs | 1 (about 170 lines) | 8 |
| lesson | none | 11 (glow position, 16px icons, widths) |
| quiz | 1 (about 580 lines, many unused rules) | about 45, mostly SVG colors and JS-generated |
| roadmap, index | none | 5 and 1 |
| progress | none | 12, all `--w` / `--h` data values, which are fine |
