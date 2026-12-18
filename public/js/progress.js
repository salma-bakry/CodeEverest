/* progress.js - the progress page. Data comes from GET /api/progress. */
(function () {
  const { escapeHtml: esc } = api;
  const byId = (id) => document.getElementById(id);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const nameOf = (title) => title.split(' · ').at(-1);                  // "Unit 2 · Control Flow" -> "Control Flow"

  /* ---------- Card glow ---------- */
  function addGlow() {
    document.querySelectorAll('.card').forEach((card) => {
      card.classList.add('spot');
      // While the mouse moves over the card, tell the CSS where it is (--mx and --my)
      card.addEventListener('mousemove', (e) => {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - box.left) + 'px');
        card.style.setProperty('--my', (e.clientY - box.top) + 'px');
      });
    });
  }

  /* ---------- 1. Statistics ---------- */
  function renderStats(d) {
    const { playground, tasks, practice, practiceTotal } = d.challenges;
    const cards = [
      ['', 'menu_book', 'Lessons completed', d.lessons.done, ` / ${d.lessons.total}`, d.path ? d.path.title : d.language],
      ['is-secondary', 'quiz', 'Quiz average', d.quizzes.average === null ? '–' : d.quizzes.average + '%', '', d.quizzes.total ? `Across ${plural(d.quizzes.total, 'quiz').replace('quizs', 'quizzes')}` : 'No quizzes yet'],
      ['is-tertiary', 'code', 'Coding challenges solved', playground + tasks, '', `${playground} from the Playground, ${tasks} from lessons`],
      ['is-primary', 'terminal', 'Playground practice', practice, ` / ${practiceTotal}`, `${d.language} practice challenges solved`],
      ['is-amber', 'bolt', 'Total XP', d.xp.toLocaleString('en-US'), '', `${d.level.toNext} XP to level ${d.level.level + 1}`],
      ['is-amber', 'local_fire_department', 'Learning streak', d.streak.days, d.streak.days === 1 ? ' day' : ' days', `Longest streak: ${plural(d.streak.longest, 'day')}`]
    ];
    byId('stats').innerHTML = cards.map(([cls, icon, label, value, of, sub]) => `
      <article class="card stat-card ${cls}">
        <div class="stat-top">
          <span class="stat-icon"><span class="material-symbols-outlined">${icon}</span></span>
          <span class="stat-label">${label}</span>
        </div>
        <div class="stat-value">${value}${of ? `<span class="stat-of">${of}</span>` : ''}</div>
        <p class="stat-sub">${esc(sub)}</p>
      </article>`).join('');
  }

  /* ---------- 2. Path and skills ---------- */
  function renderPath(d) {
    byId('pathTitle').textContent = d.path ? d.path.title : `${d.language}: coming soon`;
    byId('pathPill').textContent = `${d.steps.percent}% complete`;
    byId('pathTrack').setAttribute('aria-valuenow', d.steps.percent);
    byId('pathFill').style.setProperty('--w', d.steps.percent + '%');

    const current = d.units.findIndex((u) => u.done < u.total);
    byId('stageList').innerHTML = d.units.map((u, i) => {
      const [cls, icon] = u.done === u.total ? ['done', 'check_circle'] : i === current ? ['current', 'pending'] : ['', 'radio_button_unchecked'];
      return `<li class="stage ${cls}">
        <span class="material-symbols-outlined stage-icon ${cls === 'done' ? 'filled' : ''}">${icon}</span>
        <span class="stage-name">${esc(nameOf(u.title))}</span>
        <span class="stage-count fc">${u.done} / ${plural(u.total, 'lesson')}</span>
      </li>`;
    }).join('');

    const level = (skill) => (skill >= 70 ? ['Strong', ''] : skill >= 35 ? ['Growing', 'fill-secondary'] : ['Just starting', 'fill-amber']);
    const started = d.units.filter((u) => u.done > 0);
    byId('skillList').innerHTML = started.map((u) => {
      const [label, fill] = level(u.skill);
      return `<li class="skill">
        <div class="skill-row"><span class="skill-name">${esc(nameOf(u.title))}</span><span class="skill-level fc">${label} · ${u.skill}%</span></div>
        <div class="progress-track skill-track"><div class="progress-fill ${fill}" style="--w: ${u.skill}%"></div></div>
      </li>`;
    }).join('') || '<li class="card-text">Complete a lesson to see your skills here.</li>';
  }

  /* ---------- 3. Recent activity ---------- */
  function dayLabel(iso) {
    const start = (date) => new Date(date).setHours(0, 0, 0, 0);
    const days = Math.round((start(Date.now()) - start(iso)) / 864e5);
    return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
  }
  function renderActivity(d) {
    const kinds = {
      lesson: ['', 'menu_book', (e) => `Completed lesson: ${e.title}`],
      quiz: ['is-secondary', 'quiz', (e) => `${e.title}, scored ${e.score}%`],
      challenge: ['is-tertiary', 'code', (e) => `Solved challenge: ${e.title}`],
      task: ['is-tertiary', 'code', (e) => `Solved lesson task: ${e.title}`]
    };
    byId('activityList').innerHTML = d.recent.map((e) => {
      const [cls, icon, text] = kinds[e.type];
      return `<li class="activity ${cls}">
        <span class="activity-icon"><span class="material-symbols-outlined">${icon}</span></span>
        <div class="activity-text"><span class="activity-title">${esc(text(e))}</span><span class="activity-meta">${dayLabel(e.at)}</span></div>
        ${e.xp ? `<span class="activity-xp fc">+${e.xp} XP</span>` : ''}
      </li>`;
    }).join('') || '<li class="card-text">Nothing yet. Your lessons, quizzes and challenges appear here.</li>';
  }

  /* ---------- 4. What to do next ---------- */
  function renderNext(d) {
    const next = d.recommended;
    byId('nextTitle').textContent = next ? next.title : d.path ? 'You finished your path' : 'Coming soon';
    byId('nextText').textContent = next ? next.reason
      : d.path ? 'Every step is done. Keep your skills fresh in the Playground.'
        : `There is no ${d.language} path yet. You can choose another language in your profile.`;
    byId('nextMeta').innerHTML = next
      ? (next.minutes ? `<span><span class="material-symbols-outlined">schedule</span>${next.minutes} min</span>` : '')
        + `<span><span class="material-symbols-outlined">bolt</span>+${next.xp} XP</span>`
      : '';
    const link = byId('nextLink');
    link.href = next ? next.href : d.path ? 'roadmap.html' : 'profile.html';
    link.lastChild.textContent = next ? (next.type === 'lesson' ? ' Continue lesson' : ' Start challenge') : d.path ? ' Open roadmap' : ' Open profile';
  }

  function renderWeek(d) {
    const { days, today } = d.week;
    const total = days.reduce((sum, day) => sum + day.minutes, 0);
    const most = Math.max(...days.map((day) => day.minutes), 1);
    const hours = Math.floor(total / 60);
    byId('weekText').textContent = `About ${hours ? hours + ' h ' : ''}${total % 60} min of learning time`;
    byId('weekChart').setAttribute('aria-label', 'Minutes learned per day: ' + days.map((day) => `${day.day} ${day.minutes}`).join(', '));
    byId('weekChart').innerHTML = days.map((day, i) => `
      <div class="week-col ${i === today ? 'is-today' : i > today ? 'is-future' : ''}" title="${day.minutes} min">
        <div class="week-bar" style="--h: ${Math.max(6, Math.round(day.minutes / most * 100))}%"></div>
        <span class="week-day">${day.day}</span>
      </div>`).join('');
  }

  function renderCertificate(d) {
    const left = d.steps.total - d.steps.done;
    byId('certText').textContent = d.certificate
      ? `You earned it on ${new Date(d.certificate.issuedAt).toLocaleDateString('en-US', { dateStyle: 'long' })}.`
      : d.path ? `Finish the whole ${d.path.title} path to unlock your certificate. ${plural(left, 'step')} to go.`
        : 'Finish a learning path to unlock your certificate.';
    const button = byId('certButton');
    button.disabled = !d.certificate;
    button.setAttribute('aria-disabled', String(!d.certificate));
    button.innerHTML = `<span class="material-symbols-outlined">${d.certificate ? 'workspace_premium' : 'lock'}</span> View my certificate`;
    button.onclick = () => { location.href = 'lesson.html?certificate=1'; };
  }

  /* ---------- 5. Achievements ---------- */
  function renderAchievements(d) {
    const earned = d.achievements.filter((a) => a.earnedAt).length;
    byId('achCount').textContent = `${earned} of ${d.achievements.length} earned`;
    byId('achGrid').innerHTML = d.achievements.map((a) => `
      <article class="card ach ${a.earnedAt ? '' : 'is-locked'}">
        <span class="ach-icon"><span class="material-symbols-outlined">${a.earnedAt ? a.icon : 'lock'}</span></span>
        <h3 class="ach-title">${esc(a.title)}</h3>
        <p class="ach-text">${esc(a.description)}</p>
        ${a.progress ? `<span class="ach-progress fc">${esc(a.progress)}</span>` : ''}
      </article>`).join('');
  }

  api.get('/progress').then((d) => {
    [renderStats, renderPath, renderActivity, renderNext, renderWeek, renderCertificate, renderAchievements].forEach((render) => render(d));
    addGlow();
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }).catch((err) => { document.querySelector('.pr-intro').textContent = err.message; });
})();
