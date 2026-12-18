/* onboarding.js - "getting started": about you, placement test, path, schedule, summary.
   The questions come from the server, and the server counts the score and chooses the path. */

// Nice names for the level chips (shown in the summary)
const LEVEL_LABELS = { beginner: 'Complete beginner', some: 'I know a little', advanced: 'I have experience' };

const LAST_STEP = 5;

let questions = [];   // { id, text, options: [{ id, text }] }, filled when the test starts (see startTestIfNeeded)
let testLanguage = ''; // the language these questions belong to
let answers = [];     // answers[i] = number of the option picked for question i (kept so Back/Next never double counts)

// Everything the student chooses is kept here.
// langs is a list, but it only ever holds ONE language.
const state = { level: '', goals: [], langs: [], score: 0, path: '', days: [], minutes: 0 };

let step = 1;        // which step is showing
let q = 0;           // which test question is showing
let picked = null;   // which answer is selected for the question on screen

const el = (id) => document.getElementById(id);
const nextBtn = el('nextBtn');
const backBtn = el('backBtn');

// Show or hide something. Sets both the hidden attribute AND display,
// because classes like .btn and .card would otherwise win over [hidden].
function setShown(node, shown) {
  node.hidden = !shown;
  node.style.display = shown ? '' : 'none';
}

// Get the 5 questions (the first one matches the chosen language).
// If the student already started a test for the same language, keep their answers.
async function startTestIfNeeded() {
  const language = state.langs[0];
  if (testLanguage === language) return;
  ({ questions } = await api.get('/profile/placement?language=' + encodeURIComponent(language)));
  testLanguage = language;
  answers = [];
  q = 0;
  picked = null;
}

// The answers in the form the server expects
const answerList = () => questions.map((item, i) => ({ questionId: item.id, optionId: item.options[answers[i]]?.id }));

// Is the Next button allowed right now? (each step has its own rule)
function canGo() {
  if (step === 1) return state.level !== '' && state.langs.length > 0;
  if (step === 2) return picked !== null;
  if (step === 4) return state.days.length > 0 && state.minutes > 0;
  return true;
}

function updateNext() { nextBtn.disabled = !canGo(); }

// Show one step, hide the others, and update the progress bars
function showStep(n) {
  n = Math.max(1, Math.min(LAST_STEP, n));        // never go before step 1 or after the last step
  step = n;
  document.querySelectorAll('.step').forEach((s) => setShown(s, Number(s.dataset.step) === n));
  document.querySelectorAll('#segs .seg').forEach((s, i) => s.classList.toggle('on', i < n));
  el('stepLabel').textContent = 'Step ' + n + ' of ' + LAST_STEP;
  setShown(backBtn, n > 1);
  setShown(nextBtn, n < LAST_STEP);
  nextBtn.textContent = n === 3 ? 'Confirm this path' : 'Next';
  if (n === 2 && questions.length) { picked = answers[q] ?? null; renderQuestion(); }
  updateNext();
}

// Put the current test question on the page (and re-select the earlier answer, if any)
function renderQuestion() {
  const item = questions[q];
  el('qCount').textContent = 'Question ' + (q + 1) + ' of ' + questions.length;
  el('qText').textContent = item.text;
  el('qOptions').innerHTML = item.options
    .map((option, i) => '<button type="button" class="opt' + (picked === i ? ' selected' : '') + '" data-i="' + i + '">' + api.escapeHtml(option.text) + '</button>')
    .join('');
}

// The server counts the score and finds the path for the language, level and score
async function choosePath() {
  const language = state.langs[0];
  const result = await api.post('/profile/placement', { level: state.level, language, answers: answerList() });
  state.score = result.score;
  state.path = result.path ? result.path.title : language + ' (coming soon)';
  el('pathName').textContent = state.path;
  el('pathWhy').textContent = result.path
    ? 'You picked ' + language + ' and scored ' + result.score + ' out of ' + result.total + ' on the test.'
    : 'There is no ' + language + ' path yet. Go back and choose another language to start today.';
}

// Save everything and fill the summary
async function finish() {
  await api.post('/profile/onboarding', {
    level: state.level, language: state.langs[0], goals: state.goals, days: state.days, minutes: state.minutes, answers: answerList()
  });
  const rows = [
    ['Level', LEVEL_LABELS[state.level] || state.level],
    ['Goals', state.goals.join(', ') || 'None picked'],
    ['Language', state.langs.join(', ')],
    ['Test score', state.score + ' / ' + questions.length],
    ['Your path', state.path],
    ['Study days', state.days.join(', ')],
    ['Time per day', state.minutes + ' min']
  ];
  el('summary').innerHTML = rows
    .map((r) => '<li class="sum-row"><span class="text-muted">' + r[0] + '</span><b>' + api.escapeHtml(r[1]) + '</b></li>')
    .join('');
}

// One click listener for everything clickable
document.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip[data-group]');
  if (chip) {
    const group = chip.dataset.group;
    const value = chip.dataset.value;
    if (group === 'level') state.level = value;
    else if (group === 'minutes') state.minutes = Number(value);
    else if (group === 'langs') state.langs = [value];   // only ONE language allowed
    else {                                   // goals, days: click again to un-pick
      const list = state[group];
      const i = list.indexOf(value);
      if (i > -1) list.splice(i, 1); else list.push(value);
    }
    document.querySelectorAll('.chip[data-group="' + group + '"]').forEach((c) => {
      const cur = state[group];
      const on = Array.isArray(cur) ? cur.includes(c.dataset.value) : String(cur) === c.dataset.value;
      c.classList.toggle('selected', on);
      c.setAttribute('aria-pressed', on);
    });
    updateNext();
    return;
  }
  const opt = e.target.closest('.opt');
  if (opt) {
    picked = Number(opt.dataset.i);
    document.querySelectorAll('.opt').forEach((o) => o.classList.toggle('selected', o === opt));
    updateNext();
  }
});

nextBtn.addEventListener('click', async () => {
  if (step >= LAST_STEP || nextBtn.disabled) return;      // nothing comes after the last step
  nextBtn.disabled = true;                                // no second click while the server answers
  try {
    await goNext();
  } catch (err) {
    el('stepLabel').textContent = err.message;
    updateNext();
  }
});

async function goNext() {
  if (step === 1) await startTestIfNeeded();

  if (step === 2) {
    answers[q] = picked;                                  // remember the answer (no score counting here)
    if (q < questions.length - 1) {                       // more questions left: show the next one
      q++; picked = answers[q] ?? null; renderQuestion(); updateNext();
      return;
    }
  }

  const n = step + 1;
  if (n === 3) await choosePath();
  if (n === LAST_STEP) await finish();
  showStep(n);
}

backBtn.addEventListener('click', () => {
  if (step === 2 && q > 0) {                              // inside the test: go to the previous question
    answers[q] = picked;
    q--; picked = answers[q] ?? null; renderQuestion(); updateNext();
    return;
  }
  if (step > 1) showStep(step - 1);
});

// Languages without lessons are shown, but cannot be chosen yet
async function showLanguages() {
  const box = el('langChips');
  try {
    const { languages } = await api.get('/profile/languages');
    box.innerHTML = languages.map(({ name, ready }) => {
      const value = api.escapeHtml(name);
      return '<button type="button" class="chip" data-group="langs" data-value="' + value + '"' + (ready ? ' aria-pressed="false"' : ' disabled') + '>'
        + value + (ready ? '' : ' <small>Coming soon</small>') + '</button>';
    }).join('');
  } catch (err) {
    box.textContent = err.message;
  }
}

showStep(1);
showLanguages();