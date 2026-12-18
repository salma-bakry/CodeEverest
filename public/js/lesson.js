/* lesson.js - the lesson page: sidebar, lesson text, sandbox, "Your turn" task and certificate.
   Needs api.js and code-runner.js. The lesson in the address is its id: lesson.html?lesson=12 */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const { escapeHtml: esc, formatText } = api;
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
};

/* ---------- 1. Theme ---------- */
const root = document.documentElement;
const themeIcon = $('#theme .icon');
const syncTheme = () => { themeIcon.textContent = root.classList.contains('dark') ? 'light_mode' : 'dark_mode'; };
syncTheme();
$('#theme').onclick = () => {
  root.classList.toggle('dark');
  store.set('sx-theme', root.classList.contains('dark') ? 'dark' : 'light');
  syncTheme();
};

/* ---------- 2. State ---------- */
const FILES = { Python: ['main.py', 'example.py', 'python main.py'], JavaScript: ['main.js', 'example.js', 'node main.js'] };
let course = null;                // the answer of GET /learning/path
const units = [];                 // unit titles
const lessons = [];               // all lessons in order: { id, title, summary, task, done, grade, taskDone, unit }
const state = { cur: 0, focus: null, lesson: null };   // lesson = the full text of the open lesson
let query = '';

const doneCount = () => lessons.filter((l) => l.done).length;
const nextOpen = () => lessons.findIndex((l) => !l.done);
const files = () => FILES[course.language] || FILES.Python;

/* ---------- 3. Sidebar ---------- */
const matches = (l, q) => (l.title + ' ' + l.summary + ' ' + l.task).toLowerCase().includes(q);

function renderSide() {
  const q = query.trim().toLowerCase();
  $('#units').innerHTML = units.map((title, u) => {
    const all = lessons.filter((l) => l.unit === u);
    const shown = q ? all.filter((l) => matches(l, q)) : all;
    const done = all.filter((l) => l.done).length;
    if (!shown.length) return '';

    const open = q || lessons[state.cur].unit === u ? 'open' : '';
    return `<details class="unit" ${open}>
      <summary><span class="icon">${done === all.length ? 'task_alt' : 'folder_open'}</span>${esc(title)}<span class="cnt">${done}/${all.length}</span><span class="icon chev">expand_more</span></summary>
      ${shown.map((l) => {
        const i = lessons.indexOf(l);
        const icon = l.done ? 'check_circle' : i === state.cur ? 'play_circle' : 'radio_button_unchecked';
        return `<button class="les ${i === state.cur ? 'cur' : ''} ${l.done ? 'done' : ''}" data-i="${i}" type="button"><span class="icon">${icon}</span>${esc(l.title)}</button>`;
      }).join('')}
    </details>`;
  }).join('') || '<p class="muted nores">No lessons match your search.</p>';

  const done = doneCount();
  $('#bar').style.width = done / lessons.length * 100 + '%';
  $('#barL').textContent = `${done} / ${lessons.length} lessons · ${course.xp} XP`;
  $('#barR').textContent = Math.round(done / lessons.length * 100) + '%';

  const open = nextOpen();
  $('#prev').disabled = state.cur === 0;
  $('#next').innerHTML = state.cur === lessons.length - 1
    ? 'Finish<span class="icon">flag</span>'
    : 'Next<span class="icon">arrow_forward</span>';
  $('#resume').innerHTML = open >= 0
    ? `<span class="icon">play_arrow</span>Continue · Lesson ${open + 1}`
    : course.certificate
      ? '<span class="icon">emoji_events</span>View certificate'
      : `<span class="icon">landscape</span>Finish ${course.challengesLeft} challenge${course.challengesLeft === 1 ? '' : 's'}`;
}

$('#q').addEventListener('input', (e) => { query = e.target.value; renderSide(); });
$('#units').addEventListener('click', (e) => {
  const button = e.target.closest('.les');
  if (!button) return;
  go(+button.dataset.i);
  if (innerWidth <= 900) setSide(false);
});
$('#prev').onclick = () => go(state.cur - 1);
$('#next').onclick = () => {
  if (state.cur < lessons.length - 1) go(state.cur + 1);
  else location.href = 'roadmap.html';
};
$('#resume').onclick = () => {
  const open = nextOpen();
  if (open >= 0) go(open);
  else if (course.certificate) showCertificate();
  else location.href = 'roadmap.html';
};

// "Reset progress" needs two clicks within 3 seconds
let resetTimer = 0;
$('#rstAll').onclick = async (e) => {
  const button = e.currentTarget;
  const disarm = () => { delete button.dataset.arm; button.lastChild.textContent = 'Reset progress'; };
  if (!button.dataset.arm) {
    button.dataset.arm = 1;
    button.lastChild.textContent = 'Click again to confirm';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(disarm, 3000);
    return;
  }
  clearTimeout(resetTimer);
  try {
    await api.post('/learning/reset');
    location.href = 'lesson.html?lesson=' + lessons[0].id;
  } catch (err) {
    disarm();
    button.lastChild.textContent = err.message;
  }
};

/* ---------- 4. Lesson ---------- */
async function go(index) {
  state.cur = Math.max(0, Math.min(index, lessons.length - 1));
  const item = lessons[state.cur];
  history.replaceState(null, '', 'lesson.html?lesson=' + item.id);
  renderSide();

  let lesson;
  try {
    ({ lesson } = await api.get('/learning/lessons/' + item.id));
  } catch (err) {
    $('#lessonBody').innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    return;
  }
  if (lessons[state.cur] !== item) return;   // another lesson was opened in the meantime
  state.lesson = lesson;
  renderLesson(item, lesson);
}

function renderLesson(item, lesson) {
  const [unit, unitName] = (lesson.unitTitle || 'Lesson').split(' · ');
  const code = lesson.exampleCode || '';
  $('#lUnit').textContent = unit;
  document.title = item.title + ' · Code Everest';

  $('#lessonBody').innerHTML = `<div class="anim">
    <div class="hero">${PEAKS}<span class="eyebrow">Lesson ${state.cur + 1} of ${lessons.length} · ${esc(unitName || unit)}</span><h1 class="h aurora">${esc(lesson.title)}</h1><p class="muted">${formatText(lesson.summary)}</p><div class="meta"><span class="badge badge-brand">+${lesson.xp} XP</span><span class="badge">~${lesson.minutes} min</span></div></div>
    ${lesson.explanation ? `<div class="sec"><h3>The idea</h3><p>${formatText(lesson.explanation)}</p></div>` : ''}
    ${code ? `<div class="sec"><h3>Example</h3><div class="code-block"><div class="code-head"><div class="dots"><i></i><i></i><i></i></div><span>${files()[1]}</span><button class="btn btn-primary shine" id="runEx" type="button" style="height:1.9rem"><span class="icon" style="font-size:16px">play_arrow</span>Run in Sandbox</button></div><div class="cw"><pre class="gut">${lineNumbers(code)}</pre><pre class="code-body">${highlight(code)}</pre></div></div></div>` : ''}
    ${lesson.details.length ? `<div class="sec"><h3>Going deeper</h3>${lesson.details.map((p) => `<p style="margin-bottom:.75rem">${formatText(p)}</p>`).join('')}</div>` : ''}
    ${lesson.task ? `<div class="sec"><h3>Your turn</h3><p class="try"><b>Challenge:</b> ${formatText(lesson.task)}</p>${lesson.hasTaskCheck ? `<div class="chk"><button class="btn btn-secondary" id="chkBtn" type="button"><span class="icon">fact_check</span>Check my solution</button><span id="chkMsg" class="chkmsg ${item.taskDone ? 'ok' : ''}">${item.taskDone ? '✓ Challenge solved · +20 XP' : 'Edit the code in the Sandbox, then check it. The check reads your Sandbox code.'}</span></div>` : ''}</div>` : ''}
    <div class="qcta"><button class="btn btn-primary shine qbig" id="qgo" type="button">${finishLabel(item, lesson)}</button></div>
    <div class="lesson-nav"><button class="btn btn-secondary" id="p2" type="button" ${state.cur === 0 ? 'disabled' : ''}><span class="icon">arrow_back</span>Previous</button><button class="btn btn-primary shine" id="n2" type="button">Next lesson<span class="icon">arrow_forward</span></button></div>
  </div>`;

  $('#p2').onclick = $('#prev').onclick;
  $('#n2').onclick = $('#next').onclick;
  $('#qgo').onclick = () => finishLesson(item, lesson);
  if ($('#chkBtn')) $('#chkBtn').onclick = checkTask;
  if ($('#runEx')) $('#runEx').onclick = () => {
    if (state.focus) { state.focus = null; applyLayout(); }
    $('#code').value = code;
    syncEditor();
    run();
    panes.scrollTo({ top: $('[data-pane=sandbox]').offsetTop, behavior: 'smooth' });
  };

  $('#lessonBody').scrollTop = 0;
  $('#code').value = code;
  syncEditor();
  $('#out').innerHTML = '<span class="dim">Output appears here.</span>';
}

function finishLabel(item, lesson) {
  if (!lesson.hasQuiz) return `<span class="icon">task_alt</span>${item.done ? 'Lesson completed' : 'Mark as completed'}`;
  return `<span class="icon">quiz</span>${item.grade === null ? 'Take the quiz' : 'Review quiz · ' + item.grade + '%'}`;
}

async function finishLesson(item, lesson) {
  if (lesson.hasQuiz) { location.href = 'quiz.html?lesson=' + item.id; return; }
  if (item.done) return;
  const button = $('#qgo');
  button.disabled = true;
  try {
    const result = await api.post(`/learning/lessons/${item.id}/complete`);
    item.done = true;
    course.xp += result.xp;
    button.innerHTML = finishLabel(item, lesson);
    celebrate(result);
    renderSide();
  } catch (err) {
    button.textContent = err.message;
  }
  button.disabled = false;
}

async function checkTask() {
  const item = lessons[state.cur];
  const message = $('#chkMsg');
  const button = $('#chkBtn');
  const show = (type, text) => { message.className = 'chkmsg ' + type; message.textContent = text; };
  button.disabled = true;
  try {
    const result = await api.post(`/learning/lessons/${item.id}/task`, { code: $('#code').value });
    if (result.solved) {
      item.taskDone = true;
      course.xp += result.xp;
      show('ok', result.xp ? `✓ Solved! +${result.xp} XP` : '✓ Solved again, nice.');
      if (result.xp) confetti(70);
      celebrate(result);
      renderSide();
    } else {
      show('bad', 'Not yet. Re-read the challenge, update the code in the Sandbox, and check again.');
    }
  } catch (err) {
    show('bad', err.message);
  }
  button.disabled = false;
}

// New achievements are announced by the tutor panel and with confetti
function celebrate({ achievements = [], pathFinished }) {
  achievements.forEach((a) => say(`Achievement earned: ${a.title}. ${a.description}`));
  if (achievements.length) confetti(90);
  if (pathFinished) location.href = 'lesson.html?certificate=1';
}

/* ---------- 5. Sandbox ---------- */
const TOKENS = /(#.*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(def|class)(\s+)(\w+)|\b(and|as|assert|break|continue|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|not|or|pass|raise|return|try|while|with|yield|True|False|None|self)\b|\b(print|range|len|type|int|str|float|bool|list|dict|set|open|super|input|sum|sorted|enumerate|isinstance)(?=\()|\b(\d+(?:\.\d+)?)\b/g;

const escCode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const lineNumbers = (code) => code.split('\n').map((_, i) => i + 1).join('\n');

function highlight(code) {
  return escCode(code).replace(TOKENS, (m, comment, string, word, space, name, keyword, builtin) => {
    if (comment) return `<span class="tc">${m}</span>`;
    if (string) return `<span class="ts">${m}</span>`;
    if (word) return `<span class="tk">${word}</span>${space}<span class="tf">${name}</span>`;
    if (keyword) return `<span class="tk">${m}</span>`;
    if (builtin) return `<span class="tb">${m}</span>`;
    return `<span class="tn">${m}</span>`;
  });
}
function syncEditor() {
  const code = $('#code').value;
  $('#hlp').innerHTML = highlight(code) + '\n';
  $('#gut').textContent = lineNumbers(code);
  syncScroll();
}
function syncScroll() {
  const t = $('#code');
  $('#hlp').scrollTop = t.scrollTop;
  $('#hlp').scrollLeft = t.scrollLeft;
  $('#gut').scrollTop = t.scrollTop;
}
$('#code').addEventListener('input', syncEditor);
$('#code').addEventListener('scroll', syncScroll);
$('#code').addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  e.preventDefault();
  e.target.setRangeText('    ', e.target.selectionStart, e.target.selectionEnd, 'end');
  syncEditor();
});
$('#reset').onclick = () => { $('#code').value = state.lesson?.exampleCode || ''; syncEditor(); };

async function run() {
  const button = $('#run');
  const out = $('#out');
  if (button.disabled) return;
  const status = (text) => { out.innerHTML = `<div class="dim">${esc(text)}</div>`; };
  button.disabled = true;
  status('Running…');
  try {
    const result = await codeRunner.run({ language: course.language, code: $('#code').value, onStatus: status });
    const lines = result.output ? result.output.split('\n') : [];
    out.innerHTML = `<div class="dim">$ ${files()[2]}</div>`
      + lines.map((line) => `<div>${esc(line) || '&nbsp;'}</div>`).join('')
      + (result.error ? `<div class="chkmsg bad">${esc(result.error)}</div>`
        : (lines.length ? '' : '<div class="dim">(The code ran, but it printed nothing.)</div>') + '<div class="ok">✓ Finished</div>');
  } catch (err) {
    status(err.message);
  }
  button.disabled = false;
}
$('#run').onclick = run;

/* ---------- 6. Tutor (ready-made answers, no real AI) ---------- */
function say(text, mine) {
  const message = document.createElement('div');
  message.className = 'msg ' + (mine ? 'me' : 'bot');
  message.textContent = text;
  $('#chat').appendChild(message);
  $('#chat').scrollTop = 1e9;
}
function ask(question) {
  if (!question.trim() || !state.lesson) return;
  say(question, true);
  const { title, summary, task } = state.lesson;
  const plain = (text) => String(text || '').replace(/`|\*\*/g, '');
  const answer = /hint/i.test(question) && task
    ? 'Hint: ' + plain(task)
    : `About “${title}”: ${plain(summary)} Try changing the example in the Sandbox and run it.`;
  setTimeout(() => say(answer), 500);
}
$('#send').onclick = () => { ask($('#ask').value); $('#ask').value = ''; };
$('#ask').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#send').onclick(); });
$('#chips').innerHTML = ['Explain this lesson', 'Give me a hint', 'Quiz me'].map((t) => `<button class="chip" type="button">${t}</button>`).join('');
$('#chips').addEventListener('click', (e) => {
  if (!e.target.classList.contains('chip')) return;
  if (e.target.textContent === 'Quiz me' && $('#qgo')) $('#qgo').click();
  else ask(e.target.textContent);
});

/* ---------- 7. Certificate and confetti ---------- */
const PEAKS = '<svg viewBox="0 0 120 70"><path d="M0 70 38 12l20 30 10-14 52 42z" fill="rgb(52 211 153)"/><path d="M38 12 27 32l8 5 4-5 5 6 8-5z" fill="#fff" opacity=".8"/></svg>';

function showCertificate() {
  const grades = lessons.filter((l) => l.grade !== null).map((l) => l.grade);
  const average = grades.length ? Math.round(grades.reduce((a, b) => a + b, 0) / grades.length) : 100;
  $('#certName').value = course.fullName;
  $('#certPath').textContent = course.path.title;
  $('#cGrade').textContent = 'Average grade ' + average + '%';
  $('#cXp').textContent = course.xp + ' XP';
  $('#cDate').textContent = new Date(course.certificate.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  $('#certOv').hidden = false;
}
$('#certClose').onclick = () => { $('#certOv').hidden = true; };
$('#certPrint').onclick = () => print();

function confetti(count) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  document.body.appendChild(canvas);
  const x = canvas.getContext('2d');
  const colors = ['#34d399', '#6ee7a8', '#a3e635', '#4ade80', '#2dd4bf', '#ffffff'];
  const pieces = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * .5,
    vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4,
    s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
    c: colors[Math.random() * colors.length | 0]
  }));
  let frame = 0;
  (function tick() {
    x.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r);
      x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6);
      x.restore();
    });
    if (++frame < 240) requestAnimationFrame(tick); else canvas.remove();
  })();
}

/* ---------- 8. Layout: sidebar, split and focus ---------- */
const body = $('#body');
function setSide(open) {
  body.classList.toggle('side-closed', !open);
  $('#sideBtn .icon').textContent = open ? 'left_panel_close' : 'left_panel_open';
  store.set('ce-side', open ? '1' : '0');
}
$('#sideBtn').onclick = () => setSide(body.classList.contains('side-closed'));
setSide(store.get('ce-side') !== '0' && innerWidth > 900);

const workspace = $('#ws');
const divider = $('#vs');
const panes = $('#fscroll');
const lessonPane = $('[data-pane=lesson]');
const frame = $('.frame');
let lessonWidth = +store.get('ce-lw') || 50;

function applyLayout() {
  const f = state.focus;
  lessonPane.style.flex = f === 'lesson' ? '1 1 auto' : '0 0 ' + lessonWidth + '%';
  lessonPane.style.display = f === 'frame' ? 'none' : '';
  frame.style.display = f === 'lesson' ? 'none' : '';
  divider.style.display = f ? 'none' : '';
  $('#focus .icon').textContent = f === 'frame' ? 'close_fullscreen' : 'open_in_full';
  $('#flab').textContent = f === 'frame' ? 'Show lesson' : 'Focus';
  $('#lfocus .icon').textContent = f === 'lesson' ? 'close_fullscreen' : 'open_in_full';
  $('#lflab').textContent = f === 'lesson' ? 'Show workspace' : 'Focus';
}
divider.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  divider.setPointerCapture(e.pointerId);
  divider.classList.add('drag');
  const move = (ev) => {
    const r = workspace.getBoundingClientRect();
    lessonWidth = Math.max(25, Math.min(75, (ev.clientX - r.left) / r.width * 100));
    applyLayout();
  };
  const up = () => {
    divider.classList.remove('drag');
    store.set('ce-lw', lessonWidth);
    divider.removeEventListener('pointermove', move);
    divider.removeEventListener('pointerup', up);
  };
  divider.addEventListener('pointermove', move);
  divider.addEventListener('pointerup', up);
});
divider.addEventListener('dblclick', () => { lessonWidth = 50; store.set('ce-lw', lessonWidth); applyLayout(); });
$('#focus').onclick = () => { state.focus = state.focus === 'frame' ? null : 'frame'; applyLayout(); };
$('#lfocus').onclick = () => { state.focus = state.focus === 'lesson' ? null : 'lesson'; applyLayout(); };
$$('.ftab[data-t]').forEach((tab) => {
  tab.onclick = () => panes.scrollTo({ top: $(`[data-pane=${tab.dataset.t}]`).offsetTop, behavior: 'smooth' });
});
panes.addEventListener('scroll', () => {
  const current = panes.scrollTop > panes.clientHeight / 2 ? 'ai' : 'sandbox';
  $$('.ftab[data-t]').forEach((tab) => tab.classList.toggle('on', tab.dataset.t === current));
});
applyLayout();

/* ---------- 9. Account menu (this page does not load common.js) ---------- */
const userMenu = $('#userMenu');
const avatarBtn = $('#avatarBtn');
const setMenu = (open) => { userMenu.classList.toggle('open', open); avatarBtn.setAttribute('aria-expanded', String(open)); };
avatarBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(!userMenu.classList.contains('open')); });
document.addEventListener('click', (e) => { if (!userMenu.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

/* ---------- 10. Start ---------- */
(async function start() {
  try {
    course = await api.get('/learning/path');
  } catch (err) {
    $('#lessonBody').innerHTML = `<p class="muted">${esc(err.message)}</p>`;
    return;
  }
  course.units.forEach((unit, u) => {
    units.push(unit.title);
    unit.lessons.forEach((lesson) => lessons.push({ ...lesson, unit: u }));
  });
  if (!lessons.length) {
    $('#lessonBody').innerHTML = `<div class="hero">${PEAKS}<h1 class="h aurora">Coming soon</h1><p class="muted">There are no ${esc(course.language)} lessons yet. You can choose another language in <a class="link" href="profile.html">your profile</a>.</p></div>`;
    ['#resume', '#prev', '#next', '#rstAll', '#run'].forEach((id) => { $(id).disabled = true; });
    $('#courseTitle').textContent = course.language;
    return;
  }

  $('#courseTitle').textContent = course.path.title;
  $('#langBadge').textContent = course.language === 'Python' ? 'Python 3.12' : course.language;
  const params = new URLSearchParams(location.search);
  const wanted = Number(params.get('lesson')) || course.lastLessonId;
  go(Math.max(0, lessons.findIndex((l) => l.id === wanted)));
  if (params.has('certificate') && course.certificate) { confetti(260); showCertificate(); }
})();
