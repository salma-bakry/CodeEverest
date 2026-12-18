/* ==========================================================================
   Code Everest admin area, shared by the eight admin pages.
   Data comes from /api/admin and /api/content. The server checks every role and
   permission again, so hiding a button here is only for a tidy page.

   Sections:
     1. Labels          2. Helpers          3. Who is logged in
     4. Dashboard       5. Users            6. Permissions
     7. Content list    8. Review queue     9. Content editor
    10. Learning paths 11. Reports         12. Activity         13. Start
   ========================================================================== */
(() => {
  'use strict';

  /* ---------- 1. LABELS ---------- */

  const STATUS_LABELS = {
    active: 'Active', suspended: 'Inactive',
    draft: 'Draft', review: 'In review', published: 'Published', rejected: 'Sent back'
  };
  // Requests of authors to change live content
  const CHANGE_LABELS = {
    edit: { pending: 'Edit waiting', sent_back: 'Edit sent back', approved: 'Edit approved' },
    delete: { pending: 'Deletion waiting', sent_back: 'Deletion sent back', approved: 'Deleted' }
  };
  const EMPTY_PATH = 'Publish at least one lesson of this path first.';
  const TYPE_LABELS = { path: 'Learning path', lesson: 'Lesson', quiz: 'Quiz', challenge: 'Challenge', boss_fight: 'Boss Fight' };
  const TYPE_ICONS = { path: 'route', lesson: 'menu_book', quiz: 'quiz', challenge: 'code', boss_fight: 'bolt' };
  const TYPE_TONES = { path: '', lesson: 'info', quiz: 'warn', challenge: 'success', boss_fight: 'danger' };
  const ROLE_LABELS = { student: 'Student', content_author: 'Content Author', administrator: 'Administrator' };
  const MAX_MILESTONES = 11;

  const WORKFLOW_HINTS = {
    draft: 'Complete the details, then submit the content for review.',
    review: 'Waiting for an Administrator to publish it or send it back. It can still be changed.',
    published: 'Live for learners.',
    rejected: 'Sent back. Make the changes and submit again.'
  };

  const REPORT_TYPES = [
    { id: 'progress', name: 'Learner progress summary', desc: 'XP, streaks and completed lessons for each student.', icon: 'insights' },
    { id: 'quiz', name: 'Quiz results', desc: 'Scores and pass rates for each quiz.', icon: 'quiz' },
    { id: 'content', name: 'Content approval status', desc: 'Content changed in the period, with its status.', icon: 'fact_check' },
    { id: 'users', name: 'User accounts and roles', desc: 'Accounts created in the period, with role and status.', icon: 'group' },
    { id: 'activity', name: 'Platform activity', desc: 'Account, content and access events.', icon: 'history' }
  ];
  const PERIODS = { 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days', year: 'This year' };

  /* ---------- 2. HELPERS ---------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const { escapeHtml } = api;
  const icon = (name) => `<span class="material-symbols-outlined" aria-hidden="true">${name}</span>`;
  const plural = (count, word) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;

  let permissions = [];
  const can = (key) => permissions.includes(key);

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function formatDate(value) {
    return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // "Today, 09:14", "Yesterday, 17:20" or "18 Nov, 14:30"
  function formatTime(value) {
    const date = new Date(value);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const day = date.toDateString() === new Date().toDateString() ? 'Today'
      : date.toDateString() === yesterday.toDateString() ? 'Yesterday'
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return `${day}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  }

  const initials = (name) => name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const statusTag = (status) => `<span class="status ${status}">${STATUS_LABELS[status]}</span>`;

  // The status shown on screen. "Sent back" is a draft that an administrator returned.
  const statusOf = (item) => (item.sentBack ? 'rejected' : item.status === 'in_review' ? 'review' : item.status);
  const changeTag = ({ action, state }) =>
    `<span class="status ${{ pending: 'pending', sent_back: 'rejected', approved: 'approved' }[state]}">${CHANGE_LABELS[action][state]}</span>`;
  const editorLink = (item) => `content-editor.html?type=${item.type}&id=${item.id}`;

  function tableMessage(body, text) {
    const columns = body.closest('table').querySelectorAll('thead th').length;
    body.innerHTML = `<tr><td colspan="${columns}" class="empty-cell">${escapeHtml(text)}</td></tr>`;
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
  }

  // Runs an action once: the button is off until the server answers. Problems become a message.
  async function busy(button, action) {
    if (button.disabled) return;
    button.disabled = true;
    try { await action(); }
    catch (err) { showToast(err.message); }
    finally { button.disabled = false; }
  }

  // Waits until typing stops
  function debounce(action, ms = 300) {
    let timer = null;
    return () => { clearTimeout(timer); timer = setTimeout(action, ms); };
  }

  // Asks for a second click before something that cannot be undone
  function confirmClick(button, question) {
    if (button.dataset.sure) return true;
    const before = button.innerHTML;
    button.dataset.sure = '1';
    button.textContent = question;
    setTimeout(() => { delete button.dataset.sure; button.innerHTML = before; }, 3500);
    return false;
  }

  // Shows problems next to the fields. Returns the ones that have no field on this page.
  function showFieldErrors(form, errors) {
    const other = { ...errors };
    $$('[data-field]', form).forEach((field) => {
      const message = errors[field.dataset.field] || '';
      delete other[field.dataset.field];
      field.classList.toggle('invalid', Boolean(message));
      const line = $('.field-error', field);
      if (line) line.textContent = message;
    });
    $('.field.invalid input, .field.invalid textarea, .field.invalid select', form)?.focus();
    return Object.values(other);
  }

  // "Page 1 of 3" with two buttons. Hidden when there is only one page.
  function drawPager(id, pagination, open) {
    const pager = document.getElementById(id);
    if (!pager) return;
    const { page, totalPages } = pagination;
    pager.hidden = totalPages <= 1;
    pager.innerHTML = `
      <p class="panel-sub">Page ${page} of ${totalPages}</p>
      <div class="action-row">
        <button class="btn btn-secondary btn-sm" type="button" ${page <= 1 ? 'disabled' : ''}>Previous</button>
        <button class="btn btn-secondary btn-sm" type="button" ${page >= totalPages ? 'disabled' : ''}>Next</button>
      </div>`;
    const [previous, next] = $$('button', pager);
    previous.onclick = () => open(page - 1);
    next.onclick = () => open(page + 1);
  }

  // A dialog that asks what the author should change. Gives the text, or null when it is closed.
  function askComment(title) {
    return new Promise((resolve) => {
      const before = document.activeElement;
      const dialog = document.createElement('div');
      dialog.className = 'modal-backdrop';
      dialog.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="backTitle">
          <div class="modal-head">
            <h2 class="card-title" id="backTitle">Send back “${escapeHtml(title)}”</h2>
            <button class="ic" type="button" data-close aria-label="Close">${icon('close')}</button>
          </div>
          <form class="form-grid" novalidate>
            <div class="field" data-field="comment">
              <label for="backComment">What should the author change?</label>
              <textarea class="textarea" id="backComment" rows="4" maxlength="1000"></textarea>
              <span class="field-error"></span>
            </div>
            <div class="modal-foot">
              <button class="btn btn-secondary btn-sm" type="button" data-close>Cancel</button>
              <button class="btn btn-primary btn-sm" type="submit">Send back</button>
            </div>
          </form>
        </div>`;
      const close = (value) => {
        document.removeEventListener('keydown', onKey);
        dialog.remove();
        before?.focus();
        resolve(value);
      };
      const onKey = (e) => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', onKey);
      dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.closest('[data-close]')) close(null); });
      $('form', dialog).addEventListener('submit', (e) => {
        e.preventDefault();
        const text = $('#backComment', dialog).value.trim();
        if (text) close(text);
        else showFieldErrors(dialog, { comment: 'Tell the author what to change.' });
      });
      document.body.append(dialog);
      $('#backComment', dialog).focus();
    });
  }

  // Colors Python-like code. Escapes everything, so the output is safe HTML.
  function highlightCode(code) {
    const pattern = /(#.*|\/\/.*)|("[^"\n]*"|'[^'\n]*')|\b(def|for|while|if|elif|else|return|print|in|import|range|function|const|let|var|class)\b|\b(\d+)\b/g;
    let out = '';
    let last = 0;
    for (const match of code.matchAll(pattern)) {
      out += escapeHtml(code.slice(last, match.index));
      const cls = match[1] ? 'tok-c' : match[2] ? 'tok-s' : match[3] ? 'tok-k' : 'tok-n';
      out += `<span class="${cls}">${escapeHtml(match[0])}</span>`;
      last = match.index + match[0].length;
    }
    return out + escapeHtml(code.slice(last));
  }

  /* ---------- 3. WHO IS LOGGED IN ---------- */

  // body[data-role] shows or hides .admin-only. [data-need="create"] is shown with that permission.
  function applyRole(role) {
    document.body.dataset.role = role === 'content_author' ? 'author' : 'admin';
  }

  async function loadMe() {
    const { user, permissions: keys } = await api.get('/auth/me');
    permissions = keys;
    applyRole(user.role);
    try { localStorage.setItem('ce-role', user.role); } catch (err) { /* only used to avoid a flash */ }
    setText('roleName', ROLE_LABELS[user.role]);
    const avatar = $('#adminAvatar');
    avatar.textContent = initials(user.fullName);
    avatar.title = user.fullName;
    $$('[data-need]').forEach((el) => { el.hidden = !can(el.dataset.need); });
    return user;
  }

  // The dot on the bell: something waits for review
  async function showWaiting() {
    const dot = $('#waitingDot');
    if (!dot || document.body.dataset.role === 'author') return;
    const { types, changesWaiting } = await api.get('/content/overview');
    dot.hidden = !changesWaiting && !types.some((type) => type.counts.in_review);
  }

  function initSidebar() {
    const sidebar = $('#adminSidebar');
    const overlay = $('#adminOverlay');
    const button = $('#menuBtn');
    if (!sidebar || !overlay || !button) return;

    function setOpen(open) {
      sidebar.classList.toggle('open', open);
      overlay.classList.toggle('open', open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }

    button.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
    overlay.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  }

  /* ---------- 4. DASHBOARD ---------- */

  const FEED_STYLE = {
    'Published content': ['success', 'publish'], 'Submitted for review': ['info', 'rate_review'],
    'Sent back content': ['danger', 'block'], 'Created content': ['success', 'add_circle'],
    'Updated path order': ['info', 'route'], 'Unpublished content': ['danger', 'visibility_off'], 'Deleted draft': ['danger', 'delete'],
    'Deleted content': ['danger', 'delete'], 'Edited content': ['info', 'edit_note'], 'Asked to change content': ['info', 'rate_review'],
    'Asked to delete content': ['danger', 'rate_review'], 'Approved change': ['success', 'check'], 'Approved deletion': ['danger', 'delete'],
    'Sent back change': ['danger', 'undo'], 'Sent back deletion': ['danger', 'undo'], 'Withdrew a request': ['info', 'close']
  };

  function renderDashboard(data) {
    const period = `in the last ${data.days} days`;
    setText('statUsers', data.totalUsers.toLocaleString('en-US'));
    setText('statUsersNote', `+${data.newUsers} ${period}`);
    setText('statActive', data.activeToday);
    setText('statActiveNote', `${data.activeYesterday} yesterday`);
    setText('statLessons', data.lessonsCompleted.toLocaleString('en-US'));
    setText('statLessonsNote', `+${data.newLessonsCompleted} ${period}`);
    setText('statPass', data.passRate === null ? '–' : `${data.passRate}%`);
    setText('statPassNote', data.quizzes ? `${plural(data.quizzes, 'quiz').replace('quizs', 'quizzes')} ${period}` : `No quizzes ${period}`);

    const max = Math.max(1, ...data.activeDays.map((d) => d.learners));
    const dayName = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' });
    const chart = $('#activityChart');
    chart.innerHTML = data.activeDays.map((d) => `
      <div class="bar-col"><div class="bar" style="--h:${Math.round((d.learners / max) * 100)}%"
           title="${dayName(d.day)}: ${plural(d.learners, 'learner')}"></div></div>`).join('');
    chart.setAttribute('aria-label', 'Active learners: ' + data.activeDays.map((d) => `${dayName(d.day)} ${d.learners}`).join(', '));
    $('#activityLabels').innerHTML = data.activeDays.map((d) => `<span>${dayName(d.day)}</span>`).join('');

    $('#pathList').innerHTML = data.paths.map((p) => `
      <div class="path-row">
        <div class="path-meta"><span>${escapeHtml(p.title)} · ${plural(p.learners, 'learner')}</span><span class="fc">${p.percent}%</span></div>
        <div class="progress-track" role="progressbar" aria-label="${escapeHtml(p.title)} completion"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}">
          <div class="progress-fill" style="--w:${p.percent}%"></div>
        </div>
      </div>`).join('') || '<p class="panel-sub">No published learning paths yet.</p>';

    $('#feedList').innerHTML = data.feed.map((item) => {
      const [tone, name] = FEED_STYLE[item.action] || ['warn', 'edit_note'];
      return `
      <li class="feed-item">
        <span class="icon-tile ${tone}">${icon(name)}</span>
        <div class="feed-body">
          <p class="feed-text"><strong>${escapeHtml(item.actor)}</strong> ${escapeHtml(item.action.toLowerCase())}: “${escapeHtml(item.target)}”</p>
          <span class="feed-time">${formatTime(item.createdAt)}</span>
        </div>
      </li>`;
    }).join('') || '<li class="panel-sub">Nothing has changed yet.</li>';
  }

  async function initDashboard() {
    const tabs = $$('[data-range]');
    if (!tabs.length) return;
    const load = async (days) => renderDashboard(await api.get(`/admin/dashboard?days=${days}`));

    tabs.forEach((tab) => tab.addEventListener('click', async () => {
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-pressed', String(t === tab));
      });
      try { await load(tab.dataset.range); } catch (err) { showToast(err.message); }
    }));
    $('.report-list')?.addEventListener('click', (e) => {
      const button = e.target.closest('[data-report]');
      if (button) busy(button, () => downloadReport(button.dataset.report, $('[data-range].active').dataset.range));
    });
    await load(7);
  }

  /* ---------- 5. USERS (dashboard and user management) ---------- */

  let users = [];
  let usersRequest = 0;

  async function loadUsers(page = 1) {
    const isUsersPage = Boolean($('#usersBody'));
    const body = $('#usersBody') || $('#userRows');
    if (!body) return;

    const query = new URLSearchParams({ page, search: $('#globalSearch')?.value.trim() || '' });
    ['status', 'role'].forEach((name) => {
      const value = document.getElementById(`${name}Filter`)?.value;
      if (value && value !== 'all') query.set(name, value);
    });

    const request = ++usersRequest;
    let data;
    try { data = await api.get(`/admin/users?${query}`); }
    catch (err) { tableMessage(body, err.message); return; }
    if (request !== usersRequest) return; // a newer search is on its way

    users = isUsersPage ? data.users : data.users.slice(0, 6);
    setText('userCount', plural(data.pagination.total, 'account'));
    $$('[data-role-count]').forEach((el) => { el.textContent = data.roleCounts[el.dataset.roleCount] || 0; });
    drawPager('userPager', data.pagination, loadUsers);
    if (!users.length) tableMessage(body, 'No users match your filters.');
    else body.innerHTML = users.map((u) => userRowHtml(u, isUsersPage)).join('');
  }

  function userRowHtml(u, isUsersPage) {
    const name = escapeHtml(u.fullName);
    const actions = isUsersPage
      ? `<button class="btn btn-secondary btn-sm" type="button" data-user-edit="${u.id}" aria-label="Edit ${name}">Edit</button>
         <button class="btn btn-secondary btn-sm" type="button" data-user-toggle="${u.id}">${u.isActive ? 'Deactivate' : 'Activate'}</button>`
      : `<a class="btn btn-secondary btn-sm" href="users-management.html?edit=${u.id}&search=${encodeURIComponent(u.email)}" aria-label="Edit ${name}">Edit</a>`;
    return `
      <tr>
        <td>
          <div class="user-cell">
            <span class="avatar" aria-hidden="true">${escapeHtml(initials(u.fullName))}</span>
            <div><div class="cell-title">${name}</div><div class="cell-sub">${escapeHtml(u.email)}</div></div>
          </div>
        </td>
        <td><span class="role-tag">${ROLE_LABELS[u.role]}</span></td>
        <td>${statusTag(u.isActive ? 'active' : 'suspended')}</td>
        <td class="cell-sub">${formatDate(u.createdAt)}</td>
        <td class="cell-actions"><div class="row-actions">${actions}</div></td>
      </tr>`;
  }

  function initUsersPage(me) {
    const modal = $('#userModal');
    const form = $('#userForm');
    if (!modal || !form) return;
    let user = null; // the account in the form, or null for a new one
    let lastFocused = null;

    function open(id) {
      user = users.find((u) => u.id === id) || null;
      setText('userModalTitle', user ? 'Edit account' : 'New account');
      setText('fPasswordLabel', user ? 'New password (leave empty to keep the old one)' : 'Password');
      $('#fName').value = user ? user.fullName : '';
      $('#fEmail').value = user ? user.email : '';
      $('#fPassword').value = '';
      $('#fRole').value = user ? user.role : 'student';
      $('#fStatus').value = user && !user.isActive ? 'inactive' : 'active';
      $('#fStatus').disabled = Boolean(user && user.id === me.id);
      $('#deleteUserBtn').hidden = !user || user.id === me.id;
      showFieldErrors(form, {});
      lastFocused = document.activeElement;
      modal.hidden = false;
      $('#fName').focus();
    }
    function close() {
      if (modal.hidden) return;
      modal.hidden = true;
      lastFocused?.focus();
    }

    async function save() {
      const input = { fullName: $('#fName').value.trim(), email: $('#fEmail').value.trim().toLowerCase(), role: $('#fRole').value };
      const password = $('#fPassword').value;
      const isActive = $('#fStatus').value === 'active';
      try {
        if (!user) {
          const { id } = await api.post('/admin/users', { ...input, password });
          if (!isActive) await api.put(`/admin/users/${id}/status`, { isActive });
        } else {
          const url = `/admin/users/${user.id}`;
          if (input.fullName !== user.fullName || input.email !== user.email) await api.put(url, input);
          if (input.role !== user.role) await api.put(`${url}/role`, { role: input.role });
          if (isActive !== user.isActive) await api.put(`${url}/status`, { isActive });
          if (password) await api.post(`${url}/reset-password`, { password });
        }
      } catch (err) {
        if (!Object.keys(err.errors).length) throw err;
        showFieldErrors(form, err.errors);
        return;
      } finally {
        loadUsers(); // an earlier step may have been saved
      }
      close();
      showToast(`${input.fullName} was saved.`);
    }

    $('#newUserBtn').addEventListener('click', () => open(null));
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close-modal]')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); busy($('[type=submit]', form), save); });

    $('#deleteUserBtn').addEventListener('click', (e) => {
      if (!confirmClick(e.currentTarget, 'Click again to delete')) return;
      busy(e.currentTarget, async () => {
        await api.del(`/admin/users/${user.id}`);
        close();
        showToast(`${user.fullName} was deleted.`);
        await loadUsers();
      });
    });

    $('#usersBody').addEventListener('click', (e) => {
      const edit = e.target.closest('[data-user-edit]');
      const toggle = e.target.closest('[data-user-toggle]');
      if (edit) open(Number(edit.dataset.userEdit));
      if (!toggle) return;
      const target = users.find((u) => u.id === Number(toggle.dataset.userToggle));
      busy(toggle, async () => {
        await api.put(`/admin/users/${target.id}/status`, { isActive: !target.isActive });
        showToast(`${target.fullName} is now ${target.isActive ? 'inactive and logged out' : 'active'}.`);
        await loadUsers();
      });
    });
    return open;
  }

  // Users page: switch between the Accounts and Permissions tabs
  function initUserTabs() {
    const tabs = $$('[data-user-tab]');
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      $$('[data-user-panel]').forEach((panel) => { panel.hidden = panel.dataset.userPanel !== tab.dataset.userTab; });
    }));
  }

  /* ---------- 6. PERMISSIONS ---------- */

  async function initPermissions() {
    const body = $('#permBody');
    if (!body) return;
    let list = [];
    const changed = new Map(); // "key role" -> { key, role, allowed }

    async function load() {
      ({ permissions: list } = await api.get('/admin/permissions'));
      changed.clear();
      draw();
    }
    function cell(p, role) {
      const locked = !p.canChange.includes(role);
      const title = !locked ? '' : role === 'administrator' ? 'Required: administrators must keep this' : 'Only for administrators';
      return `<td class="center-cell"><input type="checkbox" data-key="${p.key}" data-role-name="${role}"
        ${p.roles.includes(role) ? 'checked' : ''} ${locked ? 'disabled' : ''} title="${title}"
        aria-label="${ROLE_LABELS[role]}: ${escapeHtml(p.label)}" /></td>`;
    }
    function draw() {
      body.innerHTML = list.map((p) =>
        `<tr><td>${escapeHtml(p.label)}</td>${cell(p, 'administrator')}${cell(p, 'content_author')}</tr>`).join('');
      $('#permBar').hidden = !changed.size;
    }

    body.addEventListener('change', ({ target }) => {
      const { key, roleName: role } = target.dataset;
      const same = list.find((p) => p.key === key).roles.includes(role) === target.checked;
      if (same) changed.delete(`${key} ${role}`);
      else changed.set(`${key} ${role}`, { key, role, allowed: target.checked });
      $('#permBar').hidden = !changed.size;
    });
    $('#permDiscard').addEventListener('click', () => { changed.clear(); draw(); });
    $('#permSave').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      await api.put('/admin/permissions', { changes: [...changed.values()] });
      await load();
      showToast('Permissions saved. They work from now on.');
    }));
    try { await load(); } catch (err) { tableMessage(body, err.message); }
  }

  /* ---------- 7. CONTENT LIST ---------- */

  let content = [];

  const matchesSearch = (item) => {
    const query = ($('#globalSearch')?.value || '').trim().toLowerCase();
    return !query || [item.title, item.path, item.author].some((text) => (text || '').toLowerCase().includes(query));
  };

  async function loadContent() {
    ({ items: content } = await api.get('/content/items'));
    $$('[data-count]').forEach((el) => {
      el.textContent = content.filter((item) => statusOf(item) === el.dataset.count).length;
    });
  }

  function titleCell(item) {
    const text = item.comment || item.change?.comment;
    const comment = text ? `<div class="cell-sub">Comment: ${escapeHtml(text)}</div>` : '';
    return `<td><div class="cell-title">${escapeHtml(item.title)}</div><div class="cell-sub">${TYPE_LABELS[item.type]}</div>${comment}</td>`;
  }

  async function initContentList() {
    const body = $('#contentBody');
    if (!body) return;
    let activeType = 'all';

    function draw() {
      const status = $('#contentStatus').value;
      const rows = content.filter((item) =>
        (activeType === 'all' || item.type === activeType) && (status === 'all' || (status === 'change' ? item.change : statusOf(item) === status)) && matchesSearch(item));
      setText('contentCount', plural(rows.length, 'item'));
      if (!rows.length) { tableMessage(body, 'No content matches these filters.'); return; }
      body.innerHTML = rows.map((item) => `
        <tr>
          ${titleCell(item)}
          <td class="cell-sub">${escapeHtml(item.path || '–')}</td>
          <td><div class="tag-row">${statusTag(statusOf(item))}${item.change ? changeTag(item.change) : ''}</div></td>
          <td class="cell-sub">${formatDate(item.updatedAt)}</td>
          <td class="cell-actions"><div class="row-actions">
            <a class="btn btn-secondary btn-sm" href="${editorLink(item)}" aria-label="Open ${escapeHtml(item.title)}">Open</a>
          </div></td>
        </tr>`).join('');
    }

    const tabs = $$('[data-type-tab]');
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      activeType = tab.dataset.typeTab;
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-pressed', String(t === tab));
      });
      draw();
    }));
    $('#contentStatus').addEventListener('change', draw);
    $('#globalSearch').addEventListener('input', draw);
    try { await loadContent(); draw(); } catch (err) { tableMessage(body, err.message); }
  }

  // Moves content to the next step. Used by the review queue and the editor.
  const changeStatus = (item, status, comment) => api.put(`/content/${item.type}/${item.id}/status`, { status, comment });

  /* ---------- 8. REVIEW QUEUE ---------- */

  async function initQueue() {
    const body = $('#queueBody');
    if (!body) return;

    function draw() {
      const waiting = content.filter((item) => item.status === 'in_review' || item.change?.state === 'pending');
      const rows = waiting.filter(matchesSearch);
      $('[data-count="review"]').textContent = waiting.length;
      setText('queueCount', `${rows.length} waiting`);
      if (!rows.length) { tableMessage(body, 'Nothing is waiting for review.'); return; }
      body.innerHTML = rows.map((item) => `
        <tr>
          ${titleCell(item)}
          <td class="cell-sub">${escapeHtml((item.change || item).author || '–')}</td>
          <td class="cell-sub">${escapeHtml(item.path || '–')}</td>
          <td class="cell-sub">${formatDate((item.change || item).updatedAt)}</td>
          <td class="cell-actions"><div class="row-actions" data-type="${item.type}" data-id="${item.id}">
            ${item.change ? changeTag(item.change) : ''}
            <a class="btn btn-secondary btn-sm" href="${editorLink(item)}" aria-label="${item.change ? 'Compare' : 'Open'} ${escapeHtml(item.title)}">${item.change ? 'Compare' : 'Open'}</a>
            ${can('publish') && !item.change ? `<button class="btn btn-primary btn-sm" type="button" data-do="published" ${item.canPublish ? '' : 'disabled'}>Publish</button>` : ''}
            ${can('approve') && !item.change ? '<button class="btn btn-secondary btn-sm" type="button" data-do="draft">Send back</button>' : ''}
          </div>${item.canPublish ? '' : `<div class="cell-sub">${EMPTY_PATH}</div>`}</td>
        </tr>`).join('');
    }

    async function load() {
      const [, { decisions }] = await Promise.all([loadContent(), api.get('/content/decisions')]);
      draw();
      if (!decisions.length) tableMessage($('#decidedBody'), 'No decisions yet.');
      else {
        $('#decidedBody').innerHTML = decisions.map((d) => `
          <tr>
            ${titleCell(d)}
            <td>${d.action ? changeTag(d) : statusTag(d.toStatus === 'published' ? 'published' : d.fromStatus === 'in_review' ? 'rejected' : 'draft')}</td>
            <td class="cell-sub">${formatTime(d.createdAt)}</td>
          </tr>`).join('');
      }
    }

    body.addEventListener('click', async (e) => {
      const button = e.target.closest('[data-do]');
      if (!button) return;
      const { type, id } = button.parentElement.dataset;
      const item = content.find((c) => c.type === type && c.id === Number(id));
      const status = button.dataset.do;
      const comment = status === 'draft' ? await askComment(item.title) : undefined;
      if (comment === null) return;
      busy(button, async () => {
        await changeStatus(item, status, comment);
        showToast(status === 'published' ? `“${item.title}” is live for learners.` : `“${item.title}” was sent back to the author.`);
        await load();
        await showWaiting();
      });
    });
    $('#globalSearch').addEventListener('input', draw);
    try { await load(); } catch (err) { tableMessage(body, err.message); }
  }

  /* ---------- 9. CONTENT EDITOR ---------- */

  const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
  const CHALLENGE_LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const QUESTION_LEVELS = ['Easy', 'Medium', 'Hard'];
  const optionList = (pairs, selected) => pairs.map(([value, label]) =>
    `<option value="${escapeHtml(value)}"${String(value) === String(selected) ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('');

  let rowNumber = 0; // gives every question its own radio group

  function questionRow(q = {}) {
    const n = ++rowNumber;
    const answers = Array.from({ length: Math.max(4, q.options?.length || 0) }, (_, i) => `
      <div class="answer-row">
        <input type="radio" name="correct${n}" value="${i}" ${q.correct === i ? 'checked' : ''} aria-label="Answer ${i + 1} is correct" />
        <input class="input input-field" type="text" maxlength="500" value="${escapeHtml(q.options?.[i] || '')}" placeholder="Answer ${i + 1}${i > 1 ? ' (optional)' : ''}" aria-label="Answer ${i + 1}" />
      </div>`).join('');
    return `
      <li class="editor-row" data-id="${q.id || ''}">
        <div class="editor-row-head">
          <span class="step-index"></span>
          <input class="input input-field" data-part="topic" type="text" maxlength="80" value="${escapeHtml(q.topic)}" placeholder="Topic, for example: Loops" aria-label="Topic" />
          <select class="select" data-part="difficulty" aria-label="Question difficulty">${optionList(QUESTION_LEVELS.map((l, i) => [i, l]), q.difficulty ?? 0)}</select>
          <button class="btn btn-secondary btn-sm btn-icon" type="button" data-remove-row aria-label="Remove this question">${icon('delete')}</button>
        </div>
        <textarea class="textarea" data-part="text" rows="2" placeholder="Question" aria-label="Question">${escapeHtml(q.text)}</textarea>
        ${answers}
        <textarea class="textarea" data-part="explanation" rows="2" placeholder="Explanation shown after answering (optional)" aria-label="Explanation">${escapeHtml(q.explanation)}</textarea>
      </li>`;
  }

  function testRow(t = {}) {
    return `
      <li class="editor-row">
        <div class="editor-row-head">
          <span class="step-index"></span>
          <input class="input input-field code" data-part="input" type="text" value="${escapeHtml(t.input)}" placeholder='greet("Sam")' aria-label="Function call" />
          <input class="input input-field code" data-part="expected" type="text" value="${escapeHtml(t.expected)}" placeholder="Hello, Sam" aria-label="Expected result" />
          <label class="check-label"><input type="checkbox" data-part="hidden" ${t.hidden ? 'checked' : ''} /> Hidden</label>
          <button class="btn btn-secondary btn-sm btn-icon" type="button" data-remove-row aria-label="Remove this test">${icon('delete')}</button>
        </div>
      </li>`;
  }

  // What a request changes, as [{ label, before, after, code }]
  const COMPARED = {
    title: 'Title', difficulty: 'Difficulty', language: 'Programming language', pathId: 'Learning path', unit: 'Unit', lessonId: 'Lesson',
    minutes: 'Minutes to read', xp: 'XP reward', summary: 'Summary', instructions: 'Instructions', explanation: 'Lesson text',
    exampleCode: 'Code example', details: 'Going deeper', task: 'Your turn', taskChecks: 'A correct answer must contain',
    starterCode: 'Starter code', exampleInput: 'Example input', exampleOutput: 'Example output', hints: 'Hints', tests: 'Tests', steps: 'Steps in order'
  };
  const CODE_FIELDS = ['exampleCode', 'taskChecks', 'starterCode', 'tests'];

  function findDifferences(now, next, options) {
    const titleOf = (list, id) => list.find((entry) => entry.id === id)?.title ?? '';
    const asText = {
      pathId: (id) => titleOf(options.paths, id),
      lessonId: (id) => titleOf(options.lessons, id),
      hints: (hints) => hints.join('\n'),
      tests: (tests) => tests.map((t) => `${t.input} → ${t.expected}${t.hidden ? ' (hidden)' : ''}`).join('\n'),
      steps: (steps) => steps.map((s, i) => `${i + 1}. ${s.title} · ${TYPE_LABELS[s.type]}${s.milestone ? ' · Roadmap stop' : ''}`).join('\n')
    };
    const show = (name, value) => (value == null ? '' : String(asText[name] ? asText[name](value) : value).trim());
    const rows = Object.entries(COMPARED)
      .filter(([name]) => name in now)
      .map(([name, label]) => ({ label, before: show(name, now[name]), after: show(name, next[name]), code: CODE_FIELDS.includes(name) }));

    const question = (q) => (q ? [`${q.text}`, ...q.options.map((option, i) => `${i === q.correct ? '✓' : '–'} ${option}`),
      `${q.topic} · ${QUESTION_LEVELS[q.difficulty]}`, q.explanation || ''].join('\n').trim() : '');
    if (now.questions) {
      now.questions.forEach((q, i) => rows.push({ label: `Question ${i + 1}`, before: question(q), after: question(next.questions.find((n) => n.id === q.id)) }));
      next.questions.filter((n) => !now.questions.some((q) => q.id === n.id))
        .forEach((n) => rows.push({ label: 'New question', before: '', after: question(n) }));
      const order = (item) => item.questions.filter((q) => now.questions.some((n) => n.id === q.id) && next.questions.some((n) => n.id === q.id))
        .map((q, i) => `${i + 1}. ${now.questions.find((n) => n.id === q.id).text}`).join('\n');
      rows.push({ label: 'Order of the questions', before: order(now), after: order(next) });
    }
    return rows.filter((row) => row.before !== row.after);
  }

  async function initEditor() {
    const form = $('#contentForm');
    if (!form) return;
    const params = new URLSearchParams(location.search);
    const part = (row, name) => $(`[data-part="${name}"]`, row);
    const isChallenge = (type) => type === 'challenge' || type === 'boss_fight';

    let options = { languages: [], paths: [], lessons: [] };
    let type = TYPE_LABELS[params.get('type')] ? params.get('type') : 'lesson';
    let id = Number(params.get('id')) || null;
    let status = 'draft';          // draft | review | published | rejected
    const mayWrite = () => can(type === 'path' ? 'paths' : 'create');
    let editMode = 'now';          // 'now', 'approval' (an administrator decides) or null
    let deleteMode = null;
    let editable = mayWrite();
    let change = null;             // the open request to change or delete this content
    let canPublish = true;         // false for a path without a published lesson
    let dirty = false;

    const field = (name) => form.elements[name];
    const codeField = () => (isChallenge(type) ? field('starterCode') : field('exampleCode'));

    // Shows only the fields of this content type
    function showType() {
      $$('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(type); });
      field('type').value = type;
      const levels = isChallenge(type) ? CHALLENGE_LEVELS : LEVELS;
      const current = field('difficulty').value;
      field('difficulty').innerHTML = optionList(Object.entries(levels), current in levels ? current : Object.keys(levels)[0]);
    }
    function showUnits() {
      const path = options.paths.find((p) => p.id === Number(field('pathId').value));
      $('#unitList').innerHTML = (path?.units || []).map((unit) => `<option value="${escapeHtml(unit)}"></option>`).join('');
    }
    function showPreview() {
      const code = codeField().value;
      $('#codePreview').innerHTML = code.trim() ? highlightCode(code) : '<span class="tok-c"># Your code will appear here</span>';
    }
    function numberRows() {
      ['questionList', 'testList'].forEach((list) => $$(`#${list} .step-index`).forEach((el, i) => { el.textContent = i + 1; }));
    }

    function fill(item) {
      Object.entries(item).forEach(([name, value]) => {
        const input = field(name);
        if (input && !(input instanceof RadioNodeList)) input.value = value ?? '';
      });
      if (item.hints) field('hints').value = item.hints.join('\n');
      if (item.questions) $('#questionList').innerHTML = item.questions.map(questionRow).join('');
      if (item.tests) $('#testList').innerHTML = item.tests.map(testRow).join('');
      numberRows();
    }

    function read() {
      const body = {};
      ['title', 'difficulty', 'language', 'unit', 'summary', 'explanation', 'details', 'exampleCode', 'task', 'taskChecks',
        'instructions', 'starterCode', 'exampleInput', 'exampleOutput'].forEach((name) => { body[name] = field(name).value; });
      ['pathId', 'lessonId', 'minutes', 'xp'].forEach((name) => { body[name] = Number(field(name).value); });
      body.hints = field('hints').value.split('\n');
      body.tests = $$('#testList .editor-row').map((row) => ({
        input: part(row, 'input').value, expected: part(row, 'expected').value, hidden: part(row, 'hidden').checked
      }));
      body.questions = $$('#questionList .editor-row').map((row) => {
        // Empty answers are left out, so the number of the correct one moves with them
        const filled = $$('.answer-row', row).filter((answer) => $('[type=text]', answer).value.trim());
        return {
          id: Number(row.dataset.id) || null,
          topic: part(row, 'topic').value,
          difficulty: Number(part(row, 'difficulty').value),
          text: part(row, 'text').value,
          explanation: part(row, 'explanation').value,
          options: filled.map((answer) => $('[type=text]', answer).value),
          correct: filled.findIndex((answer) => $('[type=radio]', answer).checked)
        };
      });
      return body;
    }

    // Status tag, steps, hint, and which buttons and fields can be used
    function showStatus(comment) {
      const tag = $('#statusTag');
      tag.className = `status ${status}`;
      tag.textContent = STATUS_LABELS[status];
      const stage = { draft: 0, rejected: 0, review: 1, published: 2 }[status];
      $$('#stepper .step').forEach((step, i) => {
        step.classList.toggle('done', i < stage);
        step.classList.toggle('current', i === stage);
      });
      setText('workflowHint', comment ? `Sent back: ${comment}`
        : status === 'review' && !canPublish ? `${WORKFLOW_HINTS.review} ${EMPTY_PATH}` : WORKFLOW_HINTS[status]);

      const isDraft = stage === 0;
      const show = { saveBtn: editable, submitBtn: isDraft && can('submit') && (id || editable) && change?.state !== 'pending', publishBtn: status === 'review' && can('publish'),
        rejectBtn: status === 'review' && can('approve'), unpublishBtn: status === 'published' && can('publish') && change?.state !== 'pending', deleteBtn: Boolean(deleteMode) && mayWrite() };
      Object.entries(show).forEach(([name, visible]) => { document.getElementById(name).hidden = !visible; });
      $('#publishBtn').disabled = !canPublish;
      const asks = editMode === 'approval';
      $('#saveBtn').innerHTML = icon(asks ? 'send' : 'save') + (asks ? 'Send for approval' : isDraft ? 'Save draft' : 'Save changes');
      $('#deleteBtn').innerHTML = icon('delete') + (deleteMode === 'approval' ? 'Ask to delete' : 'Delete');
      $('#readonlyNote').hidden = editable;
      setText('readonlyText', !change || !mayWrite() ? 'You can read this content but not change it.'
        : change.action === 'delete' && !can('publish') ? 'You asked to delete this content. Withdraw the request to change it again.'
          : 'A request of the author is waiting. Approve it or send it back before you change this content.');
      showChange();
      $('#formFields').disabled = !editable;
      field('type').disabled = Boolean(id);
    }

    // The card with the request: what changes, and who can do what
    function showChange() {
      $('#changeCard').hidden = !change;
      if (!change) return;
      const waits = change.state === 'pending';
      const isEdit = change.action === 'edit';
      const isAuthor = !can('publish');
      setText('changeTitle', isEdit ? 'Change of live content' : 'Request to delete this content');
      $('#changeTag').className = `status ${waits ? 'pending' : 'rejected'}`;
      setText('changeTag', CHANGE_LABELS[change.action][change.state]);
      const what = isEdit ? 'Learners see the old version until an Administrator approves it.'
        : 'When it is approved, the content disappears. Learners keep their grades and XP.';
      setText('changeText', waits ? `Sent by ${change.author || 'a deleted account'} on ${formatDate(change.updatedAt)}. ${what}`
        : `Sent back: ${change.comment} ${!isAuthor ? '' : isEdit ? 'Correct it below and send it again.' : 'Withdraw the request to continue.'}`);
      $('#approveBtn').hidden = !(waits && can('publish'));
      $('#returnBtn').hidden = !(waits && can('approve'));
      $('#withdrawBtn').hidden = !isAuthor;
      const side = (name, text, code) => `<div class="compare-side ${name === 'New' ? 'new' : ''}"><b>${name}</b><pre${code ? ' class="code"' : ''}>${escapeHtml(text) || '–'}</pre></div>`;
      $('#compareList').innerHTML = !isEdit ? '' : findDifferences(change.now, change.item, options).map((row) => `
        <section class="compare">
          <h3>${escapeHtml(row.label)}</h3>
          <div class="compare-sides">${side('Now', row.before, row.code)}${side('New', row.after, row.code)}</div>
        </section>`).join('') || '<p class="panel-sub">Nothing is different from the live version any more.</p>';
    }

    async function load() {
      if (id) {
        const data = await api.get(`/content/${type}/${id}`);
        showType();
        change = data.change && { ...data.change, now: data.item };
        editMode = data.editMode;
        deleteMode = data.deleteMode;
        canPublish = type !== 'path' || data.item.steps.some((s) => s.type === 'lesson' && s.status === 'published');
        // Authors continue with the version they sent
        fill(change?.item && !can('publish') ? change.item : data.item);
        status = data.comment ? 'rejected' : data.item.status === 'in_review' ? 'review' : data.item.status;
        editable = Boolean(editMode) && mayWrite();
        showStatus(data.comment);
        setText('editorTitle', data.item.title);
      } else {
        showType();
        showStatus();
      }
      showUnits();
      showPreview();
      dirty = false;
    }

    // Saves the form. Returns false when something is not right yet.
    async function save() {
      try {
        if (id) await api.put(`/content/${type}/${id}`, read()); // waits for approval when the content is live
        else {
          ({ id } = await api.post(`/content/${type}`, read()));
          history.replaceState(null, '', `?type=${type}&id=${id}`);
        }
      } catch (err) { return showProblems(err); }
      showFieldErrors(form, {});
      dirty = false;
      return true;
    }
    function showProblems(err) {
      if (!Object.keys(err.errors).length) throw err;
      const other = showFieldErrors(form, err.errors);
      showToast(other[0] || 'Fix the highlighted fields first.');
      return false;
    }
    async function move(to, message, comment) {
      try { await changeStatus({ type, id }, to, comment); }
      catch (err) { return showProblems(err); }
      await load();
      showToast(message);
      showWaiting().catch(() => {});
    }

    $('#saveBtn').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!(await save())) return;
      const asked = editMode === 'approval';
      await load(); // new questions get their id
      showToast(asked ? 'Sent for approval. Learners see the old version until then.' : 'Saved.');
    }));
    $('#submitBtn').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (editable && !(await save())) return;
      await move('in_review', 'Submitted for review.');
    }));
    $('#publishBtn').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (dirty && !(await save())) return;
      await move('published', 'Published. Learners can now see this content.');
    }));
    $('#rejectBtn').addEventListener('click', async (e) => {
      const button = e.currentTarget;
      const comment = await askComment(field('title').value);
      if (comment) busy(button, () => move('draft', 'Sent back to the author.', comment));
    });
    $('#unpublishBtn').addEventListener('click', (e) => {
      if (confirmClick(e.currentTarget, 'Learners will lose it. Click again')) {
        busy(e.currentTarget, () => move('draft', 'Unpublished. It is a draft again.'));
      }
    });
    $('#deleteBtn').addEventListener('click', (e) => {
      if (!confirmClick(e.currentTarget, 'Click again to delete')) return;
      busy(e.currentTarget, async () => {
        const { waiting } = await api.del(`/content/${type}/${id}`);
        dirty = false;
        if (waiting) {
          await load();
          showToast('An Administrator decides about the deletion.');
          return;
        }
        location.href = 'content-management.html';
      });
    });

    async function decide(decision, message, comment) {
      await api.put(`/content/changes/${change.id}`, { decision, comment, version: change.version });
      if (decision === 'approved' && change.action === 'delete') { location.href = 'approvals.html'; return; }
      await load();
      showToast(message);
      showWaiting().catch(() => {});
    }
    $('#approveBtn').addEventListener('click', (e) => {
      const deletes = change.action === 'delete';
      if (deletes && !confirmClick(e.currentTarget, 'Click again to delete')) return;
      busy(e.currentTarget, () => decide('approved', 'Approved. Learners can now see the new version.'));
    });
    $('#returnBtn').addEventListener('click', async (e) => {
      const button = e.currentTarget;
      const comment = await askComment(change.title);
      if (comment) busy(button, () => decide('sent_back', 'Sent back to the author.', comment));
    });
    $('#withdrawBtn').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      await api.del(`/content/changes/${change.id}`);
      await load();
      showToast('Request withdrawn. Nothing was changed.');
    }));

    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', (e) => {
      dirty = true;
      if (e.target === field('title')) setText('editorTitle', e.target.value.trim() || 'New content');
      if (e.target === codeField()) showPreview();
    });
    field('type').addEventListener('change', (e) => {
      type = e.target.value;
      editable = mayWrite();
      showType();
      showStatus();
      showPreview();
    });
    field('pathId').addEventListener('change', showUnits);
    form.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      const remove = e.target.closest('[data-remove-row]');
      if (add) {
        const list = document.getElementById(add.dataset.add);
        list.insertAdjacentHTML('beforeend', list.id === 'questionList' ? questionRow() : testRow());
        $('input', list.lastElementChild).focus();
      }
      if (remove) remove.closest('.editor-row').remove();
      if (add || remove) { dirty = true; numberRows(); }
    });
    window.addEventListener('beforeunload', (e) => { if (dirty && editable) e.preventDefault(); });

    showType(); // before the lists arrive, so fields of other types do not flash
    options = await api.get('/content/options');
    field('language').innerHTML = optionList(options.languages.map((name) => [name, name]));
    field('pathId').innerHTML = '<option value="">Choose a learning path</option>' + optionList(options.paths.map((p) => [p.id, p.title]));
    // A lesson has one quiz, so lessons that already have one are left out
    field('lessonId').innerHTML = '<option value="">Choose a lesson</option>' + optionList(options.lessons
      .filter((l) => !l.quizId || (type === 'quiz' && l.quizId === id))
      .map((l) => [l.id, l.path ? `${l.title} (${l.path})` : l.title]));
    if (!id) { $('#questionList').innerHTML = questionRow(); $('#testList').innerHTML = testRow(); numberRows(); }
    try { await load(); }
    catch (err) { editable = false; deleteMode = null; showType(); showStatus(); $('#submitBtn').hidden = true; setText('editorTitle', err.message); }
  }

  /* ---------- 10. LEARNING PATHS ---------- */

  async function initPaths() {
    const list = $('#pathOptions');
    if (!list) return;
    let paths = [];
    let path = null;      // the open path: { id, title, status, steps, choices, editable }
    let dirty = false;
    const keyOf = (step) => `${step.type}:${step.id}`;

    function drawPaths() {
      list.innerHTML = paths.map((p) => `
        <button class="path-option" type="button" data-path-id="${p.id}" aria-pressed="${p.id === path?.id}">
          <span class="path-option-main"><span class="cell-title">${escapeHtml(p.title)}</span></span>
          <span class="tag-row">${statusTag(statusOf(p))}${p.change ? changeTag(p.change) : ''}</span>
        </button>`).join('') || '<p class="panel-sub">No paths yet. Create one with “New path”.</p>';
    }

    function drawSteps() {
      const stops = path.steps.filter((s) => s.milestone).length;
      setText('stepCount', `${plural(path.steps.length, 'step')} · ${stops} of ${MAX_MILESTONES} roadmap stops`);
      setText('stepHint', dirty ? 'You have unsaved changes.' : path.editable ? 'The flag shows a step on the roadmap.' : 'You cannot change this path now.');
      $('#savePath').disabled = !dirty;
      const button = (action, name, label, disabled = false, pressed = null) => `
        <button class="btn btn-secondary btn-sm btn-icon" type="button" data-step-do="${action}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"
                ${disabled ? 'disabled' : ''} ${pressed === null ? '' : `aria-pressed="${pressed}"`}>${icon(name)}</button>`;
      $('#stepList').innerHTML = path.steps.map((s, i) => `
        <li class="step-item" data-key="${keyOf(s)}">
          <span class="step-index">${i + 1}</span>
          <span class="icon-tile ${TYPE_TONES[s.type]}">${icon(TYPE_ICONS[s.type])}</span>
          <div class="step-main">
            <a class="cell-title" href="${editorLink(s)}">${escapeHtml(s.title)}</a>
            <div class="cell-sub">${TYPE_LABELS[s.type]}${s.milestone ? ' · Roadmap stop' : ''}</div>
          </div>
          ${statusTag(statusOf(s))}
          ${path.editable ? `<div class="row-actions">
            ${button('milestone', 'flag', `Show ${s.title} on the roadmap`, !s.milestone && stops >= MAX_MILESTONES, s.milestone)}
            ${button('up', 'arrow_upward', `Move ${s.title} up`, i === 0)}
            ${button('down', 'arrow_downward', `Move ${s.title} down`, i === path.steps.length - 1)}
            ${button('remove', 'delete', `Remove ${s.title} from this path`)}
          </div>` : ''}
        </li>`).join('') || '<li class="step-empty panel-sub">No steps yet. Write a lesson for this path first.</li>';

      const used = new Set(path.steps.map(keyOf));
      $('#addStep').innerHTML = '<option value="">Choose content to add</option>' + path.choices
        .filter((c) => !used.has(keyOf(c)))
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((c) => `<option value="${keyOf(c)}">${escapeHtml(c.title)} · ${TYPE_LABELS[c.type]}</option>`).join('');
    }

    async function open(id) {
      const { item, choices, editMode, change } = await api.get(`/content/path/${id}`);
      const isAuthor = !can('publish');
      // Authors continue with the order they sent
      const steps = (isAuthor && change?.item?.steps) || item.steps;
      path = { ...item, steps, choices, editable: Boolean(editMode) && can('paths'), asks: editMode === 'approval' };
      dirty = false;
      setText('pathFormTitle', path.title);
      const shown = statusOf(paths.find((p) => p.id === id) || path);
      $('#pathStatus').className = `status ${shown}`;
      $('#pathStatus').textContent = STATUS_LABELS[shown];
      $('#pathDetails').href = editorLink({ type: 'path', id });
      $('#pathEditor').hidden = false;
      setText('savePathText', path.asks ? 'Send for approval' : 'Save order');

      const waits = change?.state === 'pending';
      const live = item.steps.some((s) => s.type === 'lesson' && s.status === 'published');
      const moves = { in_review: item.status === 'draft' && can('submit') && !waits, published: item.status === 'in_review' && can('publish'),
        draft: item.status === 'in_review' && can('approve') };
      $$('[data-path-move]').forEach((button) => { button.hidden = !moves[button.dataset.pathMove]; });
      $('[data-path-move="published"]').disabled = !live;
      const note = change && waits ? `${CHANGE_LABELS[change.action].pending}. ${isAuthor ? 'Learners see the old version until an Administrator approves it. Open “Details” to withdraw it.' : 'Open “Details” to compare it and decide.'}`
        : change ? `Sent back: ${change.comment}`
          : item.status === 'in_review' && !live ? `${EMPTY_PATH} Learners would see an empty path.` : '';
      $('#pathNote').hidden = !note;
      $('#pathNote p').textContent = note;
      $$('[data-path-edit]').forEach((el) => { el.hidden = !path.editable; });
      drawPaths();
      drawSteps();
    }

    list.addEventListener('click', (e) => {
      const button = e.target.closest('[data-path-id]');
      if (!button || (dirty && !confirm('Leave this path without saving the new order?'))) return;
      open(Number(button.dataset.pathId)).catch((err) => showToast(err.message));
    });

    $('#stepList').addEventListener('click', (e) => {
      const button = e.target.closest('[data-step-do]');
      if (!button) return;
      const { key } = button.closest('.step-item').dataset;
      const action = button.dataset.stepDo;
      const i = path.steps.findIndex((s) => keyOf(s) === key);
      const [step] = path.steps.splice(i, 1);
      if (action === 'milestone') path.steps.splice(i, 0, { ...step, milestone: !step.milestone });
      if (action === 'up') path.steps.splice(i - 1, 0, step);
      if (action === 'down') path.steps.splice(i + 1, 0, step);
      dirty = true;
      drawSteps();
      $(`[data-key="${key}"] [data-step-do="${action}"]`)?.focus();
    });

    $('#addStepBtn').addEventListener('click', () => {
      const step = path.choices.find((c) => keyOf(c) === $('#addStep').value);
      if (!step) return;
      path.steps.push({ ...step, milestone: false });
      dirty = true;
      drawSteps();
    });

    $('#savePath').addEventListener('click', async (e) => {
      await busy(e.currentTarget, async () => {
        await api.put(`/content/path/${path.id}/steps`, { steps: path.steps.map(({ type, id, milestone }) => ({ type, id, milestone })) });
        const asked = path.asks;
        dirty = false;
        await reload();
        showToast(asked ? 'Sent for approval. Learners see the old order until then.' : 'Order saved.');
      });
      drawSteps();
    });
    async function reload() {
      await loadContent();
      paths = content.filter((item) => item.type === 'path');
      await open(path.id);
    }
    $$('[data-path-move]').forEach((button) => button.addEventListener('click', async () => {
      if (dirty) { showToast('Save the order first.'); return; }
      const to = button.dataset.pathMove;
      const comment = to === 'draft' ? await askComment(path.title) : undefined;
      if (comment === null) return;
      await busy(button, async () => {
        await changeStatus({ type: 'path', id: path.id }, to, comment);
        showToast({ in_review: 'Submitted for review.', published: 'Published. Learners can now see this path.', draft: 'Sent back to the author.' }[to]);
        await reload();
        await showWaiting();
      });
    }));
    window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

    try {
      await loadContent();
      paths = content.filter((item) => item.type === 'path');
      const wanted = Number(new URLSearchParams(location.search).get('id'));
      const first = paths.find((p) => p.id === wanted) || paths[0];
      if (first) await open(first.id);
      else drawPaths();
    } catch (err) { list.innerHTML = `<p class="panel-sub">${escapeHtml(err.message)}</p>`; }
  }

  /* ---------- 11. REPORTS ---------- */

  // Saves the request in the history and downloads the file
  async function downloadReport(type, period) {
    const { id } = await api.post('/admin/reports', { type, period: String(period) });
    location.href = `/api/admin/reports/${id}/download`;
    showToast('The CSV file is downloading.');
  }

  async function initReports() {
    const cards = $('#reportCards');
    if (!cards) return;
    const nameOf = (type) => REPORT_TYPES.find((r) => r.id === type).name;

    cards.innerHTML = REPORT_TYPES.map((r) => `
      <article class="card">
        <div class="stat-top"><span class="icon-tile">${icon(r.icon)}</span><span class="pill">CSV</span></div>
        <h3 class="card-title">${r.name}</h3>
        <p class="card-text">${r.desc}</p>
        <button class="btn btn-secondary btn-sm" type="button" data-report="${r.id}" aria-label="Generate ${r.name}">Generate</button>
      </article>`).join('');
    $('#repType').innerHTML = optionList(REPORT_TYPES.map((r) => [r.id, r.name]));
    $('#repRange').innerHTML = optionList(['7', '30', '90', 'year'].map((p) => [p, PERIODS[p]]), '30');

    async function loadHistory() {
      const body = $('#exportBody');
      try {
        const { exports } = await api.get('/admin/reports');
        if (!exports.length) { tableMessage(body, 'No exports yet. Generate a report to add it here.'); return; }
        body.innerHTML = exports.map((x) => `
          <tr>
            <td class="cell-title">${nameOf(x.type)}</td>
            <td class="cell-sub">${PERIODS[x.period]}</td>
            <td class="cell-sub">${escapeHtml(x.requestedBy || 'Deleted account')}</td>
            <td class="cell-sub">${formatTime(x.createdAt)}</td>
            <td class="cell-actions"><a class="btn btn-secondary btn-sm btn-icon" href="/api/admin/reports/${x.id}/download" title="Download" aria-label="Download ${nameOf(x.type)}">${icon('download')}</a></td>
          </tr>`).join('');
      } catch (err) { tableMessage(body, err.message); }
    }
    const generate = (button, type) => busy(button, async () => {
      await downloadReport(type, $('#repRange').value);
      await loadHistory();
    });

    $('#reportForm').addEventListener('submit', (e) => { e.preventDefault(); generate($('[type=submit]', e.target), $('#repType').value); });
    cards.addEventListener('click', (e) => {
      const button = e.target.closest('[data-report]');
      if (button) generate(button, button.dataset.report);
    });
    await loadHistory();
  }

  /* ---------- 12. ACTIVITY ---------- */

  async function initActivity() {
    const body = $('#actBody');
    if (!body) return;
    let latest = 0;

    async function load(page = 1) {
      const query = new URLSearchParams({ page, search: $('#globalSearch').value.trim(), category: $('#actCategory').value });
      const request = ++latest;
      let data;
      try { data = await api.get(`/admin/activity?${query}`); }
      catch (err) { tableMessage(body, err.message); return; }
      if (request !== latest) return;
      setText('actCount', plural(data.pagination.total, 'event'));
      $$('[data-act-stat]').forEach((el) => { el.textContent = data.counts[el.dataset.actStat].toLocaleString('en-US'); });
      drawPager('actPager', data.pagination, load);
      if (!data.events.length) { tableMessage(body, 'No events match these filters.'); return; }
      body.innerHTML = data.events.map((a) => `
        <tr>
          <td><span class="feed-time">${formatTime(a.createdAt)}</span></td>
          <td class="cell-title">${escapeHtml(a.actor)}</td>
          <td>${escapeHtml(a.action)}</td>
          <td class="cell-sub">${escapeHtml(a.target)}</td>
          <td><span class="role-tag">${a.category}</span></td>
        </tr>`).join('');
    }
    $('#globalSearch').addEventListener('input', debounce(() => load()));
    $('#actCategory').addEventListener('change', () => load());
    await load();
  }

  /* ---------- 13. START ---------- */

  document.addEventListener('DOMContentLoaded', async () => {
    let role = null;
    try { role = localStorage.getItem('ce-role'); } catch (err) { /* shown as administrator until the server answers */ }
    applyRole(role);
    initSidebar();
    initUserTabs();

    let me;
    try { me = await loadMe(); } catch (err) { showToast(err.message); return; }
    showWaiting().catch(() => {});

    const params = new URLSearchParams(location.search);
    const openUser = initUsersPage(me);
    const search = $('#globalSearch');
    if (search && params.get('search')) search.value = params.get('search');
    // The editor has no list, so a search there opens the content list
    if ($('#contentForm')) {
      search?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') location.href = `content-management.html?search=${encodeURIComponent(search.value.trim())}`;
      });
    }
    if ($('#usersBody') || $('#userRows')) {
      $('#globalSearch').addEventListener('input', debounce(() => loadUsers()));
      ['statusFilter', 'roleFilter'].forEach((id) => document.getElementById(id)?.addEventListener('change', () => loadUsers()));
    }

    const results = await Promise.allSettled([
      initDashboard(), loadUsers(), initPermissions(), initContentList(), initQueue(), initEditor(), initPaths(), initReports(), initActivity()
    ]);
    results.filter((r) => r.status === 'rejected').forEach((r) => showToast(r.reason.message));

    // users-management.html?edit=ID opens that account (used by the dashboard)
    const editId = Number(params.get('edit'));
    if (openUser && users.some((u) => u.id === editId)) openUser(editId);
  });
})();
