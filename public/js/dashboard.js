/* dashboard.js - the student dashboard. Data comes from GET /api/progress and /api/progress/goals. */

const { escapeHtml: esc } = api;
const splitUnit = (title) => title.split(' · ');            // "Unit 2 · Control Flow" -> ["Unit 2", "Control Flow"]

/* 1. Plain text values: any element with data-bind="key" */
function bindValues(data) {
  const current = data.units.find((u) => u.done < u.total) || data.units.at(-1);
  const next = data.recommended;
  const values = {
    name: data.fullName.split(' ')[0],
    pathName: data.path ? data.path.title : data.language,
    currentStageText: current ? splitUnit(current.title).join(': ') : 'the start',
    lessonsDone: data.lessons.done,
    lessonsTotal: data.lessons.total,
    stagesDone: data.units.filter((u) => u.done === u.total).length,
    stagesTotal: data.units.length,
    quizAvg: data.quizzes.average ?? 0,
    overallPct: data.steps.percent,
    streakDays: data.streak.days,
    recTitle: next ? next.title : data.path ? 'You finished your path' : 'Coming soon',
    recStage: next?.unit ? splitUnit(next.unit).join(': ') : data.path ? data.path.title : data.language,
    recTime: next?.minutes ? `${next.minutes} min` : next ? `+${next.xp} XP` : 'Any time',
    recReason: next ? next.reason
      : data.path ? 'Every step is done. Look at your certificate, or practice in the Playground.'
        : `There is no ${data.language} path yet. You can choose another language in your profile.`
  };
  $$('[data-bind]').forEach((el) => { el.textContent = values[el.dataset.bind] ?? ''; });

  const button = $('#startLesson');
  button.href = next ? next.href : data.path ? 'lesson.html?certificate=1' : 'profile.html';
  button.lastChild.textContent = next ? (next.type === 'lesson' ? 'Start lesson' : 'Start challenge')
    : data.path ? 'View certificate' : 'Open profile';
}

/* 2. More recommendations */
function renderMore(data) {
  const weakest = data.topics.find((t) => t.score < 67);
  const rows = [
    { icon: 'fitness_center', title: 'Practice in the Playground', meta: `${data.challenges.practice} of ${data.challenges.practiceTotal} challenges solved`, href: 'playground.html' }
  ];
  if (weakest) rows.push({ icon: 'replay', title: `Review: ${weakest.topic}`, meta: `${weakest.score}% of your answers were right`, href: 'lesson.html' });
  $('#recList').innerHTML = rows.map((r) => `
    <a class="rec-row" href="${r.href}">
      <span class="rec-icon"><span class="material-symbols-outlined">${r.icon}</span></span>
      <span class="stack">
        <span class="rec-title">${esc(r.title)}</span>
        <span class="rec-meta">${esc(r.meta)}</span>
      </span>
    </a>`).join('');
}

/* 3. Overall progress bar + one segment per unit */
function renderProgress(data) {
  const current = data.units.findIndex((u) => u.done < u.total);
  $('#overallFill').dataset.w = data.steps.percent;
  $('#overallTrack').setAttribute('aria-valuenow', data.steps.percent);
  $('#stageSegs').innerHTML = data.units.map((unit, i) => {
    const cls = unit.done === unit.total ? 'on' : i === current ? 'on pulse-seg' : '';
    return `<i class="seg ${cls}" title="${esc(unit.title)}"></i>`;
  }).join('');
}

/* 4. Daily goals + ring */
function updateRing(goals) {
  const done = goals.filter((g) => g.done).length;
  $('#goalRing').style.setProperty('--p', Math.round((done / goals.length) * 100));
  $('#goalRing').setAttribute('aria-label', `${done} of ${goals.length} daily goals done`);
  $('#goalRingValue').textContent = `${done}/${goals.length}`;
}

function renderGoals(goals) {
  const list = $('#goalList');
  list.innerHTML = goals.map((g, i) => `
    <button class="goal ${g.done ? 'done' : ''}" type="button" data-i="${i}" aria-pressed="${g.done}">
      <span class="goal-check"><span class="material-symbols-outlined">check</span></span>
      <span class="goal-text">${esc(g.text)}</span>
    </button>`).join('');

  list.addEventListener('click', async (e) => {
    const button = e.target.closest('.goal');
    if (!button) return;
    const goal = goals[button.dataset.i];
    const show = (done) => {
      goal.done = done;
      button.classList.toggle('done', done);
      button.setAttribute('aria-pressed', done);
      updateRing(goals);
    };
    const done = !goal.done;
    show(done);                                              // at once, so it feels quick
    try { await api.put('/progress/goals/' + goal.id, { done }); } catch (err) { show(!done); }
  });
}

/* 5. Streak: week strip (Monday first), counts back from today */
function renderWeek(data) {
  const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const { days, today } = data.week;
  // Not studied yet today: the streak counts back from yesterday
  const last = days[today].minutes > 0 || data.streak.days === 0 ? today : today - 1;
  $('#week').innerHTML = letters.map((letter, i) => {
    const done = i <= last && last - i < data.streak.days;
    return `<div class="day ${done ? 'done' : ''} ${i === today ? 'today' : ''}" title="${names[i]}">
      <span class="day-dot"><span class="material-symbols-outlined">check</span></span>${letter}
    </div>`;
  }).join('');
}

/* 6. Achievements (brief): the newest earned ones first, then the next ones to earn */
function renderAchievements(data) {
  const shown = [...data.achievements]
    .sort((a, b) => (b.earnedAt || '').localeCompare(a.earnedAt || ''))
    .slice(0, 4);
  $('#achievements').innerHTML = shown.map((a) => `
    <div class="achievement ${a.earnedAt ? '' : 'locked'}">
      <span class="achievement-icon"><span class="material-symbols-outlined">${a.earnedAt ? a.icon : 'lock'}</span></span>
      <span class="achievement-title">${esc(a.title)}</span>
      <span class="achievement-desc">${esc(a.description)}</span>
    </div>`).join('');
}

/* 7. Topics to focus on */
function renderTopics(data) {
  const level = (score) => (score >= 80 ? ['Strong', 'pill-tertiary', 'fill-tertiary']
    : score >= 60 ? ['Good', '', '']
      : ['Needs practice', 'pill-warn', 'fill-warn']);
  $('#focusList').innerHTML = data.topics.map((t) => {
    const [label, pill, fill] = level(t.score);
    return `<div class="focus-row">
      <div class="focus-top"><span>${esc(t.topic)}</span><span class="pill ${pill}">${label}</span></div>
      <div class="progress-track"><div class="progress-fill ${fill}" data-w="${t.score}"></div></div>
    </div>`;
  }).join('') || '<p class="card-text">Take your first quiz to see which topics need practice.</p>';
}

(async function start() {
  try {
    const [data, { goals }] = await Promise.all([api.get('/progress'), api.get('/progress/goals')]);
    bindValues(data);
    renderMore(data);
    renderProgress(data);
    renderGoals(goals);
    renderWeek(data);
    renderAchievements(data);
    renderTopics(data);

    /* Start animations after first paint (bars fill, ring sweeps) */
    updateRing(goals);
    $('#goalRing').style.setProperty('--p', 0);
    setTimeout(() => {
      $$('.progress-fill[data-w]').forEach((el) => el.style.setProperty('--w', el.dataset.w + '%'));
      updateRing(goals);
    }, 250);
  } catch (err) {
    $('.page-head .text-muted').textContent = err.message;
  }
})();
