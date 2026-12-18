/* =========================================================
   admin.js
   Demo behavior for every admin and content author page.
   Starting data is hard-coded below. Changes made on the pages
   (users, roles, approvals, paths, reports) are saved in this
   browser's localStorage so they carry across pages.
   "Reset demo data" in the sidebar returns to the starting data.
   A backend will replace this later.
   Each feature checks that its element exists first, so this one
   file runs on every admin page.
   ========================================================= */

(function () {
  'use strict';

  const STORE_KEY = 'codeEverest.adminDemo.v2';
  const SIGNED_IN_ADMIN = 'Karim Fathy';
  const SIGNED_IN_AUTHOR = 'Nour Khaled';

  /* ---------- 1. DEMO DATA ---------- */

  // Daily active learners for the dashboard chart
  const WEEKLY_ACTIVE = [
    { day: 'Mon', value: 312 }, { day: 'Tue', value: 348 }, { day: 'Wed', value: 296 },
    { day: 'Thu', value: 371 }, { day: 'Fri', value: 254 }, { day: 'Sat', value: 188 },
    { day: 'Sun', value: 205 }
  ];

  // Average completion per learning path (dashboard bars)
  const LEARNING_PATHS = [
    { name: 'Python Foundations', percent: 78 },
    { name: 'Web Basics (HTML & CSS)', percent: 61 },
    { name: 'JavaScript Essentials', percent: 44 },
    { name: 'Data Structures', percent: 23 }
  ];

  // Roles: 'Student', 'Content Author', 'Administrator'
  // Statuses: 'active', 'pending', 'suspended'
  const USERS = [
    { id: 1, name: 'Sara Hassan', email: 'sara.hassan@example.com', role: 'Student', status: 'active', joined: '2026-11-14' },
    { id: 2, name: 'Omar Ali', email: 'omar.ali@example.com', role: 'Student', status: 'active', joined: '2026-11-13' },
    { id: 3, name: 'Nour Khaled', email: 'nour.khaled@example.com', role: 'Content Author', status: 'active', joined: '2026-11-11' },
    { id: 4, name: 'Youssef Adel', email: 'youssef.adel@example.com', role: 'Student', status: 'pending', joined: '2026-11-10' },
    { id: 5, name: 'Mariam Samir', email: 'mariam.samir@example.com', role: 'Student', status: 'suspended', joined: '2026-11-07' },
    { id: 6, name: 'Karim Fathy', email: 'karim.fathy@example.com', role: 'Administrator', status: 'active', joined: '2026-10-28' }
  ];

  // Dashboard: recent content activity
  const FEED = [
    { type: 'success', icon: 'publish', html: '<strong>Nour Khaled</strong> published the lesson “Python Loops”', time: '10 min ago' },
    { type: 'info', icon: 'rate_review', html: '<strong>Nour Khaled</strong> submitted “Intro to Functions” for review', time: '1 hour ago' },
    { type: 'warn', icon: 'edit_note', html: '<strong>Nour Khaled</strong> edited the quiz “Variables Check”', time: '3 hours ago' },
    { type: 'danger', icon: 'block', html: 'Review of “Recursion Boss Fight” was <strong>rejected</strong>', time: 'Yesterday' },
    { type: 'success', icon: 'add_circle', html: '<strong>Karim Fathy</strong> created the path “Data Structures”', time: 'Yesterday' }
  ];

  // Content. type: path | lesson | quiz | exercise | boss
  // status: draft | review | approved | published | rejected
  const CONTENT = [
    { id: 1, type: 'path', title: 'Python Foundations', path: '—', status: 'published', updated: '2026-11-12', difficulty: 'Beginner', author: 'Karim Fathy', summary: 'Start programming with Python from zero.', body: '', code: '' },
    { id: 2, type: 'lesson', title: 'Python Loops', path: 'Python Foundations', status: 'published', updated: '2026-11-18', difficulty: 'Beginner', author: 'Nour Khaled', summary: 'How for loops repeat code.', body: 'A loop repeats a block of code for each item.', code: 'for number in range(3):\n    print(number)  # prints 0, 1, 2' },
    { id: 3, type: 'lesson', title: 'Intro to Functions', path: 'Python Foundations', status: 'review', updated: '2026-11-17', difficulty: 'Beginner', author: 'Nour Khaled', summary: 'Group code into reusable blocks.', body: '', code: 'def greet(name):\n    return "Hello " + name' },
    { id: 4, type: 'quiz', title: 'Variables Check', path: 'Python Foundations', status: 'draft', updated: '2026-11-16', difficulty: 'Beginner', author: 'Nour Khaled', summary: 'Five questions on variables.', body: '', code: '' },
    { id: 5, type: 'exercise', title: 'Print a Greeting', path: 'Python Foundations', status: 'approved', updated: '2026-11-15', difficulty: 'Beginner', author: 'Nour Khaled', summary: 'Print your name with print().', body: '', code: '' },
    { id: 6, type: 'boss', title: 'Recursion Boss Fight', path: 'Data Structures', status: 'rejected', updated: '2026-11-14', difficulty: 'Advanced', author: 'Nour Khaled', summary: 'Solve a recursion challenge.', body: '', code: '' },
    { id: 7, type: 'lesson', title: 'CSS Flexbox', path: 'Web Basics (HTML & CSS)', status: 'draft', updated: '2026-11-13', difficulty: 'Intermediate', author: 'Nour Khaled', summary: 'Align items in rows and columns.', body: '', code: '' },
    { id: 8, type: 'quiz', title: 'JavaScript Functions Quiz', path: 'JavaScript Essentials', status: 'review', updated: '2026-11-12', difficulty: 'Intermediate', author: 'Nour Khaled', summary: 'Check your function knowledge.', body: '', code: '' },
    { id: 9, type: 'path', title: 'Data Structures', path: '—', status: 'draft', updated: '2026-11-11', difficulty: 'Advanced', author: 'Karim Fathy', summary: 'Arrays, stacks and queues.', body: '', code: '' },
    { id: 10, type: 'exercise', title: 'Reverse a List', path: 'Data Structures', status: 'published', updated: '2026-11-10', difficulty: 'Intermediate', author: 'Nour Khaled', summary: 'Reverse a list without a helper.', body: '', code: '' },
    { id: 11, type: 'boss', title: 'Loop Dragon', path: 'Python Foundations', status: 'published', updated: '2026-11-09', difficulty: 'Beginner', author: 'Nour Khaled', summary: 'Defeat the dragon with loops.', body: '', code: '' },
    { id: 12, type: 'path', title: 'Web Basics (HTML & CSS)', path: '—', status: 'published', updated: '2026-11-08', difficulty: 'Beginner', author: 'Karim Fathy', summary: 'HTML structure and CSS styling.', body: '', code: '' },
    { id: 13, type: 'path', title: 'JavaScript Essentials', path: '—', status: 'draft', updated: '2026-11-07', difficulty: 'Intermediate', author: 'Karim Fathy', summary: 'Variables, functions and the DOM.', body: '', code: '' }
  ];

  // Ordered steps for each path. Key = path id, value = content ids in learner order.
  const PATH_STEPS = { 1: [2, 3, 4, 5, 11], 9: [10, 6], 12: [7], 13: [8] };

  // Access permissions. lockAdmin = administrators cannot remove it.
  const PERMISSIONS = [
    { key: 'view-stats', label: 'View dashboard statistics', admin: true, author: false },
    { key: 'manage-users', label: 'Manage user accounts', admin: true, author: false },
    { key: 'manage-roles', label: 'Assign roles and permissions', admin: true, author: false, lockAdmin: true },
    { key: 'reports', label: 'Export reports', admin: true, author: false },
    { key: 'activity', label: 'View platform activity log', admin: true, author: false },
    { key: 'create', label: 'Create and edit content', admin: false, author: true },
    { key: 'paths', label: 'Organize learning paths', admin: false, author: true },
    { key: 'submit', label: 'Submit content for review', admin: false, author: true },
    { key: 'approve', label: 'Approve or reject content', admin: true, author: false },
    { key: 'publish', label: 'Publish approved content', admin: false, author: true }
  ];

  const DEFAULT_PERMS = Object.fromEntries(
    PERMISSIONS.map((p) => [p.key, { admin: p.admin, author: p.author }])
  );

  // Reports
  const REPORT_TYPES = [
    { id: 'progress', name: 'Learner progress summary', desc: 'XP, streaks and completed lessons for each student.', formats: ['CSV', 'PDF'] },
    { id: 'quiz', name: 'Quiz results', desc: 'Scores and pass rates for each quiz.', formats: ['CSV', 'PDF'] },
    { id: 'content', name: 'Content approval status', desc: 'Drafts, reviews, approvals and published items.', formats: ['CSV'] },
    { id: 'users', name: 'User accounts and roles', desc: 'Every account with its role and status.', formats: ['CSV'] },
    { id: 'activity', name: 'Platform activity', desc: 'Account, content and access events.', formats: ['CSV'] }
  ];
  const REPORT_ICONS = { progress: 'insights', quiz: 'quiz', content: 'fact_check', users: 'group', activity: 'history' };
  const RANGES = [
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
    { value: '90', label: 'Last 90 days' },
    { value: 'year', label: 'This year' }
  ];

  const EXPORTS = [
    { id: 1, report: 'Learner progress summary', period: 'Last 30 days', format: 'CSV', by: 'Karim Fathy', created: '18 Nov, 14:30' },
    { id: 2, report: 'Quiz results', period: 'Last 7 days', format: 'PDF', by: 'Karim Fathy', created: '17 Nov, 10:12' }
  ];

  // Audit log. category: Account | Content | Access | Security
  const ACTIVITY = [
    { time: 'Today, 09:14', user: 'Nour Khaled', action: 'Published lesson', target: 'Python Loops', category: 'Content' },
    { time: 'Today, 08:52', user: 'Omar Ali', action: 'Signed in', target: 'omar.ali@example.com', category: 'Account' },
    { time: 'Today, 08:40', user: 'Unknown user', action: 'Failed sign-in (3 attempts)', target: 'mariam.samir@example.com', category: 'Security' },
    { time: 'Today, 08:31', user: 'Nour Khaled', action: 'Submitted for review', target: 'Intro to Functions', category: 'Content' },
    { time: 'Yesterday, 17:20', user: 'Karim Fathy', action: 'Changed role', target: 'Nour Khaled: Student → Content Author', category: 'Access' },
    { time: 'Yesterday, 16:05', user: 'Karim Fathy', action: 'Suspended account', target: 'Mariam Samir', category: 'Access' },
    { time: 'Yesterday, 11:48', user: 'Karim Fathy', action: 'Rejected content', target: 'Recursion Boss Fight', category: 'Content' },
    { time: 'Yesterday, 10:02', user: 'Youssef Adel', action: 'Registered account', target: 'youssef.adel@example.com', category: 'Account' },
    { time: '18 Nov, 14:30', user: 'Karim Fathy', action: 'Exported report', target: 'Learner progress summary (CSV)', category: 'Access' },
    { time: '18 Nov, 09:15', user: 'Unknown user', action: 'Password reset requested', target: 'sara.hassan@example.com', category: 'Security' },
    { time: '17 Nov, 19:44', user: 'Nour Khaled', action: 'Edited quiz', target: 'Variables Check', category: 'Content' },
    { time: '17 Nov, 12:05', user: 'Karim Fathy', action: 'Created learning path', target: 'Data Structures', category: 'Content' }
  ];

  const STATUS_LABELS = {
    active: 'Active', pending: 'Pending', suspended: 'Suspended',
    draft: 'Draft', review: 'In review', approved: 'Approved', published: 'Published', rejected: 'Rejected'
  };
  const TYPE_LABELS = { path: 'Learning path', lesson: 'Lesson', quiz: 'Quiz', exercise: 'Exercise', boss: 'Boss Fight' };
  const TYPE_ICONS = { path: 'route', lesson: 'menu_book', quiz: 'quiz', exercise: 'code', boss: 'bolt' };
  const TYPE_TONES = { path: '', lesson: 'info', quiz: 'warn', exercise: 'success', boss: 'danger' };
  const ROLE_NAMES = { admin: 'Administrator', author: 'Content Author' };
  const ROLE_OPTIONS = ['Student', 'Content Author', 'Administrator'];

  const WORKFLOW_HINTS = {
    draft: 'Complete the details, then submit the content for review.',
    review: 'Waiting for an Administrator to approve or reject this content.',
    approved: 'Approved. You can publish it now.',
    published: 'Live for learners. Saving changes starts a new draft.',
    rejected: 'Rejected. Make the changes and submit again.'
  };
  const ACTION_MESSAGES = {
    draft: 'Draft saved. Saved in this browser only.',
    review: 'Submitted for review.',
    approved: 'Approved. The author can now publish.',
    rejected: 'Rejected. The author can edit and submit again.',
    published: 'Published. Learners can now see this content.'
  };
  const ACTIVITY_LABELS = {
    draft: 'Saved draft', review: 'Submitted for review', approved: 'Approved content',
    rejected: 'Rejected content', published: 'Published content'
  };

  // Sample AI suggestions (demo only)
  const AI_SAMPLE = [
    'Summary: keep it under 25 words so it fits the lesson card.',
    'Code: add a comment that explains what the example prints.',
    'Clarity: define the term "recursion" before you use it in the body.',
    'Accessibility: describe the code example in text for screen reader users.'
  ];

  /* ---------- 2. STATE ---------- */

  let savedPerms = clone(DEFAULT_PERMS);
  let draftPerms = clone(DEFAULT_PERMS);
  let selectedPathId = null;
  let activeType = 'all';
  let editingUserId = null;
  let lastFocused = null;

  /* ---------- 3. HELPERS ---------- */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Escape text before putting it into HTML
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function initials(name) {
    return name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  }

  function formatDate(isoDate) {
    return new Date(isoDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function nowLabel() {
    return new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setDisabled(id, disabled) {
    const el = document.getElementById(id);
    if (el) el.disabled = disabled;
  }

  // Shows or hides a validation message on a .field wrapper
  function setFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.classList.toggle('invalid', Boolean(message));
    const errorEl = field.querySelector('.field-error');
    if (errorEl) errorEl.textContent = message;
  }

  // Search text from the top bar, lowercased
  function searchQuery() {
    return ($('#globalSearch')?.value || '').trim().toLowerCase();
  }

  // Name of whoever is "signed in" (follows the demo role switch)
  function currentName() {
    return document.body.dataset.role === 'author' ? SIGNED_IN_AUTHOR : SIGNED_IN_ADMIN;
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

  // Adds a row to the audit log (kept at the top, newest first)
  function logActivity(action, target, category) {
    ACTIVITY.unshift({ time: 'Just now', user: currentName(), action, target, category });
    if (ACTIVITY.length > 200) ACTIVITY.length = 200;
  }

  function getContent(id) {
    return CONTENT.find((c) => c.id === id);
  }

  function pathsList() {
    return CONTENT.filter((c) => c.type === 'path');
  }

  function matchesContent(item, query) {
    return !query ||
      item.title.toLowerCase().includes(query) ||
      item.path.toLowerCase().includes(query) ||
      (item.author || '').toLowerCase().includes(query);
  }

  // Replaces the contents of an array in place (keeps the same reference)
  function replaceContents(target, source) {
    target.splice(0, target.length, ...source);
  }

  // Demo persistence: save and load this browser's changes
  function loadDemo() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.USERS)) replaceContents(USERS, data.USERS);
      if (Array.isArray(data.CONTENT)) replaceContents(CONTENT, data.CONTENT);
      if (Array.isArray(data.EXPORTS)) replaceContents(EXPORTS, data.EXPORTS);
      if (Array.isArray(data.ACTIVITY)) replaceContents(ACTIVITY, data.ACTIVITY);
      if (data.PATH_STEPS && typeof data.PATH_STEPS === 'object') {
        Object.keys(PATH_STEPS).forEach((k) => delete PATH_STEPS[k]);
        Object.assign(PATH_STEPS, data.PATH_STEPS);
      }
      if (data.PERMS && typeof data.PERMS === 'object') {
        savedPerms = Object.assign(clone(DEFAULT_PERMS), data.PERMS);
      }
    } catch (err) {
      // Storage is blocked or the saved data is damaged: keep the built-in demo data
    }
    draftPerms = clone(savedPerms);
  }

  function saveDemo() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        USERS, CONTENT, EXPORTS, ACTIVITY, PATH_STEPS, PERMS: savedPerms
      }));
    } catch (err) {
      // Storage is blocked: changes last until the page is refreshed
    }
  }

  // Colors Python-like code. Escapes everything, so the output is safe HTML.
  function highlightCode(code) {
    const pattern = /(#.*)|("[^"\n]*"|'[^'\n]*')|\b(def|for|while|if|elif|else|return|print|in|import|range)\b|\b(\d+)\b/g;
    let out = '';
    let last = 0;
    let match;
    while ((match = pattern.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, match.index));
      const cls = match[1] ? 'tok-c' : match[2] ? 'tok-s' : match[3] ? 'tok-k' : 'tok-n';
      out += `<span class="${cls}">${escapeHtml(match[0])}</span>`;
      last = pattern.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  /* ---------- 4. DASHBOARD ---------- */

  function renderChart() {
    const chart = $('#activityChart');
    const labels = $('#activityLabels');
    if (!chart || !labels) return;

    const max = Math.max(...WEEKLY_ACTIVE.map((d) => d.value));
    chart.innerHTML = WEEKLY_ACTIVE.map((d) => {
      const percent = Math.round((d.value / max) * 100);
      return `<div class="bar-col">
                <div class="bar" style="--h:${percent}%" title="${d.day}: ${d.value} learners"></div>
              </div>`;
    }).join('');
    labels.innerHTML = WEEKLY_ACTIVE.map((d) => `<span>${d.day}</span>`).join('');
  }

  // Only the dashboard has #pathList (the Learning paths page uses #pathOptions)
  function renderPaths() {
    const list = $('#pathList');
    if (!list) return;

    list.innerHTML = LEARNING_PATHS.map((p) => `
      <div class="path-row">
        <div class="path-meta">
          <span>${escapeHtml(p.name)}</span>
          <span class="fc">${p.percent}%</span>
        </div>
        <div class="progress-track" role="progressbar"
             aria-label="${escapeHtml(p.name)} completion"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}">
          <div class="progress-fill" style="--w:${p.percent}%"></div>
        </div>
      </div>`).join('');
  }

  function renderFeed() {
    const feed = $('#feedList');
    if (!feed) return;

    feed.innerHTML = FEED.map((item) => `
      <li class="feed-item">
        <span class="icon-tile ${item.type}">
          <span class="material-symbols-outlined" aria-hidden="true">${item.icon}</span>
        </span>
        <div class="feed-body">
          <p class="feed-text">${item.html}</p>
          <span class="feed-time">${escapeHtml(item.time)}</span>
        </div>
      </li>`).join('');
  }

  /* ---------- 5. USERS (dashboard and user management) ---------- */

  function renderUsers() {
    const body = $('#usersBody') || $('#userRows');
    if (!body) return;
    const isUsersPage = body.id === 'usersBody';

    const query = searchQuery();
    const status = $('#statusFilter')?.value || 'all';
    const role = $('#roleFilter')?.value || 'all';

    const rows = USERS.filter((u) =>
      (!query || u.name.toLowerCase().includes(query) || u.email.toLowerCase().includes(query)) &&
      (status === 'all' || u.status === status) &&
      (role === 'all' || u.role === role)
    );

    setText('userCount', `${rows.length} of ${USERS.length} users`);

    if (rows.length === 0) {
      body.innerHTML = '<tr><td colspan="5" class="empty-cell">No users match your filters.</td></tr>';
      return;
    }
    body.innerHTML = rows.map((u) => userRowHtml(u, isUsersPage)).join('');
  }

  function userRowHtml(u, isUsersPage) {
    const editBtn = isUsersPage
      ? `<button class="btn btn-secondary btn-sm" type="button" data-user-edit="${u.id}">Edit</button>`
      : `<button class="btn btn-secondary btn-sm" type="button" data-user-action="edit" data-name="${escapeHtml(u.name)}">Edit</button>`;
    const toggleBtn = isUsersPage
      ? `<button class="btn btn-secondary btn-sm" type="button" data-user-toggle="${u.id}">${u.status === 'suspended' ? 'Activate' : 'Suspend'}</button>`
      : '';

    return `
      <tr>
        <td>
          <div class="user-cell">
            <span class="avatar" aria-hidden="true">${initials(u.name)}</span>
            <div>
              <div class="cell-title">${escapeHtml(u.name)}</div>
              <div class="cell-sub">${escapeHtml(u.email)}</div>
            </div>
          </div>
        </td>
        <td><span class="role-tag">${escapeHtml(u.role)}</span></td>
        <td><span class="status ${u.status}">${STATUS_LABELS[u.status]}</span></td>
        <td class="cell-sub">${formatDate(u.joined)}</td>
        <td class="cell-actions"><div class="row-actions">${editBtn}${toggleBtn}</div></td>
      </tr>`;
  }

  /* ---------- 6. CONTENT MANAGEMENT ---------- */

  function renderContentStats() {
    const count = (status) => CONTENT.filter((c) => c.status === status).length;
    setText('cntPublished', count('published'));
    setText('cntReview', count('review'));
    setText('cntDraft', count('draft'));
    setText('cntRejected', count('rejected'));
  }

  // Any element with data-count="status" shows how many items have that status
  function renderCounts() {
    $$('[data-count]').forEach((el) => {
      el.textContent = CONTENT.filter((c) => c.status === el.dataset.count).length;
    });
  }

  function renderContent() {
    const body = $('#contentBody');
    if (!body) return;

    const status = $('#contentStatus')?.value || 'all';
    const query = searchQuery();

    const rows = CONTENT.filter((c) =>
      (activeType === 'all' || c.type === activeType) &&
      (status === 'all' || c.status === status) &&
      matchesContent(c, query)
    );

    setText('contentCount', `${rows.length} item${rows.length === 1 ? '' : 's'}`);

    if (rows.length === 0) {
      body.innerHTML = '<tr><td colspan="5" class="empty-cell">No content matches these filters.</td></tr>';
      return;
    }

    body.innerHTML = rows.map((c) => `
      <tr>
        <td>
          <div class="cell-title">${escapeHtml(c.title)}</div>
          <div class="cell-sub">${TYPE_LABELS[c.type]}</div>
        </td>
        <td class="cell-sub">${escapeHtml(c.path)}</td>
        <td><span class="status ${c.status}">${STATUS_LABELS[c.status]}</span></td>
        <td class="cell-sub">${formatDate(c.updated)}</td>
        <td class="cell-actions">
          <div class="row-actions">
            <a class="btn btn-secondary btn-sm" href="content-editor.html?id=${c.id}">Edit</a>
            <button class="btn btn-secondary btn-sm author-only" type="button" data-content-archive="${c.id}">Archive</button>
          </div>
        </td>
      </tr>`).join('');
  }

  function initContentTabs() {
    const tabs = $$('[data-type-tab]');
    if (!tabs.length) return;

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        activeType = tab.dataset.typeTab;
        tabs.forEach((t) => {
          const selected = t === tab;
          t.classList.toggle('active', selected);
          t.setAttribute('aria-pressed', String(selected));
        });
        renderContent();
      });
    });
  }

  /* ---------- 7. USER MODAL (user management page) ---------- */

  function openUserModal(id) {
    const modal = $('#userModal');
    if (!modal) return;

    const user = id ? USERS.find((u) => u.id === id) : null;
    editingUserId = user ? user.id : null;

    setText('userModalTitle', user ? 'Edit user' : 'New user');
    $('#fName').value = user ? user.name : '';
    $('#fEmail').value = user ? user.email : '';
    $('#fRole').value = user ? user.role : 'Student';
    $('#fStatus').value = user ? user.status : 'pending';
    setFieldError('fNameField', '');
    setFieldError('fEmailField', '');
    setFieldError('fRoleField', '');

    lastFocused = document.activeElement;
    modal.hidden = false;
    $('#fName').focus();
  }

  function closeUserModal() {
    const modal = $('#userModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (lastFocused) lastFocused.focus();
  }

  function saveUser(e) {
    e.preventDefault();

    const name = $('#fName').value.trim();
    const email = $('#fEmail').value.trim();
    const role = $('#fRole').value;
    const status = $('#fStatus').value;

    const nameError = name.length < 2 ? 'Enter at least 2 characters.' : '';
    const emailError = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.';
    setFieldError('fNameField', nameError);
    setFieldError('fEmailField', emailError);

    if (nameError || emailError) {
      $('.field.invalid input').focus();
      return;
    }

    if (editingUserId) {
      const user = USERS.find((u) => u.id === editingUserId);
      if (user.name === SIGNED_IN_ADMIN && role !== user.role) {
        setFieldError('fRoleField', 'You cannot change your own role.');
        return;
      }
      Object.assign(user, { name, email, role, status });
      logActivity('Updated account', name, 'Access');
      showToast(`Demo: ${name} was updated and saved in this browser.`);
    } else {
      const id = USERS.reduce((max, u) => Math.max(max, u.id), 0) + 1;
      USERS.push({ id, name, email, role, status, joined: todayIso() });
      logActivity('Created account', name, 'Access');
      showToast(`Demo: ${name} was added to the table.`);
    }

    saveDemo();
    closeUserModal();
    refreshAll();
  }

  function toggleUser(id) {
    const user = USERS.find((u) => u.id === id);
    if (!user) return;
    const suspending = user.status !== 'suspended';
    user.status = suspending ? 'suspended' : 'active';
    logActivity(suspending ? 'Suspended account' : 'Reactivated account', user.name, 'Access');
    saveDemo();
    refreshAll();
    showToast(`Demo: ${user.name} is now ${STATUS_LABELS[user.status].toLowerCase()}.`);
  }

  function initUserModal() {
    const modal = $('#userModal');
    const form = $('#userForm');
    if (!modal || !form) return;

    $('#newUserBtn')?.addEventListener('click', () => openUserModal(null));
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close-modal]')) closeUserModal();
    });
    form.addEventListener('submit', saveUser);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeUserModal();
    });
  }

  /* ---------- 8. CONTENT EDITOR ---------- */

  function initEditor() {
    const form = $('#contentForm');
    if (!form) return;

    const params = new URLSearchParams(window.location.search);
    const existing = getContent(Number(params.get('id')));

    let contentId = existing ? existing.id : null;
    let status = existing ? existing.status : 'draft';

    // Learning path names come from the saved paths
    $('#cPath').insertAdjacentHTML('beforeend',
      pathsList().map((p) => `<option value="${escapeHtml(p.title)}">${escapeHtml(p.title)}</option>`).join(''));

    function readForm() {
      return {
        type: $('#cType').value,
        title: $('#cTitle').value.trim(),
        path: $('#cPath').value,
        difficulty: $('#cDifficulty').value,
        summary: $('#cSummary').value.trim(),
        body: $('#cBody').value.trim(),
        code: $('#cCode').value
      };
    }

    function fillForm(item) {
      $('#cType').value = item.type;
      $('#cTitle').value = item.title;
      $('#cPath').value = item.path;
      $('#cDifficulty').value = item.difficulty;
      $('#cSummary').value = item.summary || '';
      $('#cBody').value = item.body || '';
      $('#cCode').value = item.code || '';
    }

    function updatePreview() {
      const code = $('#cCode').value;
      $('#codePreview').innerHTML = code.trim()
        ? highlightCode(code)
        : '<span class="tok-c"># Your code example will appear here</span>';
    }

    // Updates the status tag, stepper, hint and which buttons are enabled
    function render() {
      const tag = $('#statusTag');
      tag.className = `status ${status}`;
      tag.textContent = STATUS_LABELS[status];
      setText('workflowHint', WORKFLOW_HINTS[status]);

      const order = ['draft', 'review', 'approved', 'published'];
      const stage = status === 'rejected' ? 1 : order.indexOf(status);
      $$('#stepper .step').forEach((step, i) => {
        step.classList.toggle('done', i < stage);
        step.classList.toggle('current', i === stage);
      });

      setDisabled('saveBtn', status === 'review');
      setDisabled('submitBtn', !(status === 'draft' || status === 'rejected'));
      setDisabled('approveBtn', status !== 'review');
      setDisabled('rejectBtn', status !== 'review');
      setDisabled('publishBtn', status !== 'approved');
    }

    // Saves changes and moves the item to newStatus.
    // withForm = true when the author edits the form; false for admin actions.
    function persist(newStatus, withForm) {
      if (!withForm && !contentId) return;

      let fields = {};
      if (withForm) {
        fields = readForm();
        const titleError = fields.title.length < 3 ? 'Enter a title with at least 3 characters.' : '';
        const summaryError = newStatus === 'review' && !fields.summary ? 'Add a short summary before submitting.' : '';
        setFieldError('titleField', titleError);
        setFieldError('summaryField', summaryError);

        if (titleError || summaryError) {
          $('.field.invalid input, .field.invalid textarea').focus();
          showToast('Fix the highlighted fields first.');
          return;
        }
      }

      const today = todayIso();
      let record;
      if (contentId) {
        record = getContent(contentId);
        Object.assign(record, fields, { status: newStatus, updated: today });
      } else {
        contentId = CONTENT.reduce((max, c) => Math.max(max, c.id), 0) + 1;
        record = { id: contentId, ...fields, author: currentName(), status: newStatus, updated: today };
        CONTENT.push(record);
        try { history.replaceState(null, '', `?id=${contentId}`); } catch (err) { /* file:// may block this; safe to ignore */ }
      }

      status = newStatus;
      logActivity(ACTIVITY_LABELS[newStatus], record.title, 'Content');
      saveDemo();
      render();
      showToast(ACTION_MESSAGES[newStatus]);
    }

    function runAiReview() {
      const btn = $('#aiBtn');
      const list = $('#aiList');
      const line = $('#aiStatus');

      btn.disabled = true;
      list.innerHTML = '';
      line.innerHTML = '<span class="material-symbols-outlined spin" aria-hidden="true">progress_activity</span> Reviewing (demo)…';

      setTimeout(() => {
        list.innerHTML = AI_SAMPLE.map((tip) => `
          <li class="ai-item">
            <span class="material-symbols-outlined" aria-hidden="true">auto_awesome</span>
            <span>${escapeHtml(tip)}</span>
          </li>`).join('');
        line.textContent = 'Done. These are sample suggestions only.';
        btn.disabled = false;
      }, 900);
    }

    // Start
    if (existing) fillForm(existing);
    updatePreview();
    render();
    setText('editorTitle', existing ? existing.title : 'New content');

    $('#cTitle').addEventListener('input', () => {
      setText('editorTitle', $('#cTitle').value.trim() || 'New content');
    });
    $('#cCode').addEventListener('input', updatePreview);
    $('#saveBtn').addEventListener('click', () => persist('draft', true));
    $('#submitBtn').addEventListener('click', () => persist('review', true));
    $('#approveBtn').addEventListener('click', () => persist('approved', false));
    $('#rejectBtn').addEventListener('click', () => persist('rejected', false));
    $('#publishBtn').addEventListener('click', () => persist('published', false));
    $('#aiBtn').addEventListener('click', runAiReview);
    form.addEventListener('submit', (e) => e.preventDefault());
  }

  /* ---------- 9. REVIEW QUEUE (approvals) ---------- */

  function renderQueue() {
    const body = $('#queueBody');
    if (!body) return;

    const query = searchQuery();
    const rows = CONTENT.filter((c) => c.status === 'review' && matchesContent(c, query));
    setText('queueCount', `${rows.length} waiting`);

    if (rows.length === 0) {
      body.innerHTML = '<tr><td colspan="5" class="empty-cell">Nothing is waiting for review.</td></tr>';
      return;
    }

    body.innerHTML = rows.map((c) => `
      <tr>
        <td>
          <div class="cell-title">${escapeHtml(c.title)}</div>
          <div class="cell-sub">${TYPE_LABELS[c.type]}</div>
        </td>
        <td class="cell-sub">${escapeHtml(c.author || '—')}</td>
        <td class="cell-sub">${escapeHtml(c.path)}</td>
        <td class="cell-sub">${formatDate(c.updated)}</td>
        <td class="cell-actions">
          <div class="row-actions">
            <a class="btn btn-secondary btn-sm" href="content-editor.html?id=${c.id}">Open</a>
            <button class="btn btn-primary btn-sm admin-only" type="button" data-q-approve="${c.id}">Approve</button>
            <button class="btn btn-secondary btn-sm admin-only" type="button" data-q-reject="${c.id}">Reject</button>
          </div>
        </td>
      </tr>`).join('');
  }

  function renderDecided() {
    const body = $('#decidedBody');
    if (!body) return;

    const rows = CONTENT
      .filter((c) => ['approved', 'rejected', 'published'].includes(c.status))
      .sort((a, b) => b.updated.localeCompare(a.updated));

    body.innerHTML = rows.length
      ? rows.map((c) => `
        <tr>
          <td><div class="cell-title">${escapeHtml(c.title)}</div><div class="cell-sub">${TYPE_LABELS[c.type]}</div></td>
          <td><span class="status ${c.status}">${STATUS_LABELS[c.status]}</span></td>
          <td class="cell-sub">${formatDate(c.updated)}</td>
        </tr>`).join('')
      : '<tr><td colspan="3" class="empty-cell">No decisions yet.</td></tr>';
  }

  function decideContent(id, status) {
    const item = getContent(id);
    if (!item) return;
    item.status = status;
    item.updated = todayIso();
    logActivity(ACTIVITY_LABELS[status], item.title, 'Content');
    saveDemo();
    refreshAll();
    showToast(status === 'approved'
      ? `Demo: "${item.title}" approved. The author can now publish it.`
      : `Demo: "${item.title}" rejected. The author can edit and resubmit.`);
  }

  /* ---------- 10. LEARNING PATHS ---------- */

  // Content items in a path, in order
  function stepsOf(pathId) {
    return (PATH_STEPS[pathId] || []).map((id) => getContent(id)).filter(Boolean);
  }

  // Which path currently holds this content item (undefined if none)
  function pathOfStep(contentId) {
    return Object.keys(PATH_STEPS).find((pid) => PATH_STEPS[pid].includes(contentId));
  }

  function renderPathList() {
    const list = $('#pathOptions');
    if (!list) return;

    const paths = pathsList();
    list.innerHTML = paths.length
      ? paths.map((p) => `
        <button class="path-option" type="button" data-path-id="${p.id}"
                aria-pressed="${p.id === selectedPathId}">
          <span class="path-option-main">
            <span class="cell-title">${escapeHtml(p.title)}</span>
            <span class="cell-sub">${stepsOf(p.id).length} steps</span>
          </span>
          <span class="status ${p.status}">${STATUS_LABELS[p.status]}</span>
        </button>`).join('')
      : '<p class="panel-sub">No paths yet. Create one with “New path”.</p>';
  }

  function renderSteps() {
    const list = $('#stepList');
    if (!list || !selectedPathId) return;

    const steps = stepsOf(selectedPathId);
    setText('stepCount', `${steps.length} step${steps.length === 1 ? '' : 's'}`);

    if (steps.length === 0) {
      list.innerHTML = '<li class="step-empty panel-sub">No steps yet. Add a lesson, quiz, exercise or Boss Fight below.</li>';
      return;
    }

    list.innerHTML = steps.map((s, i) => `
      <li class="step-item">
        <span class="step-index">${i + 1}</span>
        <span class="icon-tile ${TYPE_TONES[s.type]}">
          <span class="material-symbols-outlined" aria-hidden="true">${TYPE_ICONS[s.type]}</span>
        </span>
        <div class="step-main">
          <div class="cell-title">${escapeHtml(s.title)}</div>
          <div class="cell-sub">${TYPE_LABELS[s.type]} · ${escapeHtml(s.difficulty)}</div>
        </div>
        <span class="status ${s.status}">${STATUS_LABELS[s.status]}</span>
        <div class="row-actions author-only">
          <button class="btn btn-secondary btn-sm btn-icon" type="button" data-step-up="${s.id}"
                  aria-label="Move ${escapeHtml(s.title)} up" ${i === 0 ? 'disabled' : ''}>
            <span class="material-symbols-outlined" aria-hidden="true">arrow_upward</span>
          </button>
          <button class="btn btn-secondary btn-sm btn-icon" type="button" data-step-down="${s.id}"
                  aria-label="Move ${escapeHtml(s.title)} down" ${i === steps.length - 1 ? 'disabled' : ''}>
            <span class="material-symbols-outlined" aria-hidden="true">arrow_downward</span>
          </button>
          <button class="btn btn-secondary btn-sm btn-icon" type="button" data-step-remove="${s.id}"
                  aria-label="Remove ${escapeHtml(s.title)} from this path">
            <span class="material-symbols-outlined" aria-hidden="true">delete</span>
          </button>
        </div>
      </li>`).join('');
  }

  function renderAddOptions() {
    const select = $('#addStep');
    if (!select || !selectedPathId) return;

    const inPath = PATH_STEPS[selectedPathId] || [];
    const options = CONTENT
      .filter((c) => c.type !== 'path' && !inPath.includes(c.id))
      .sort((a, b) => a.title.localeCompare(b.title));

    select.innerHTML = '<option value="">Choose content to add</option>' + options.map((c) => {
      const owner = pathOfStep(c.id);
      const note = owner !== undefined ? ` (in ${getContent(Number(owner)).title})` : '';
      return `<option value="${c.id}">${escapeHtml(c.title)} · ${TYPE_LABELS[c.type]}${escapeHtml(note)}</option>`;
    }).join('');
  }

  function selectPath(id) {
    selectedPathId = id;
    const path = pathsList().find((p) => p.id === id);
    const editor = $('#pathEditor');
    if (editor) editor.hidden = !path;

    if (path) {
      $('#pathName').value = path.title;
      $('#pathStatus').className = `status ${path.status}`;
      $('#pathStatus').textContent = STATUS_LABELS[path.status];
    }
    renderPathList();
    renderSteps();
    renderAddOptions();
  }

  function moveStep(stepId, delta) {
    const list = PATH_STEPS[selectedPathId];
    const i = list.indexOf(stepId);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    renderSteps();
  }

  function removeStep(stepId) {
    PATH_STEPS[selectedPathId] = PATH_STEPS[selectedPathId].filter((x) => x !== stepId);
    renderSteps();
    renderAddOptions();
    renderPathList();
  }

  function addStep(stepId) {
    if (!selectedPathId) return;
    const current = pathOfStep(stepId);
    if (current !== undefined) {
      PATH_STEPS[current] = PATH_STEPS[current].filter((x) => x !== stepId);
    }
    PATH_STEPS[selectedPathId] = [...(PATH_STEPS[selectedPathId] || []), stepId];
    renderSteps();
    renderAddOptions();
    renderPathList();
  }

  function savePathOrder() {
    Object.keys(PATH_STEPS).forEach((pid) => {
      const path = getContent(Number(pid));
      if (!path) return;
      PATH_STEPS[pid].forEach((stepId) => {
        const item = getContent(stepId);
        if (item) item.path = path.title;
      });
    });

    const path = getContent(selectedPathId);
    if (path) logActivity('Updated path order', path.title, 'Content');
    saveDemo();
    renderPathList();
    renderAddOptions();
    showToast('Demo: path order saved in this browser.');
  }

  function createPath() {
    const id = CONTENT.reduce((max, c) => Math.max(max, c.id), 0) + 1;
    CONTENT.push({
      id, type: 'path', title: 'New learning path', path: '—', status: 'draft',
      updated: todayIso(), difficulty: 'Beginner', author: currentName(), summary: '', body: '', code: ''
    });
    PATH_STEPS[id] = [];
    logActivity('Created learning path', 'New learning path', 'Content');
    saveDemo();
    selectPath(id);
    $('#pathName').focus();
    $('#pathName').select();
    showToast('Demo: new path created as a draft.');
  }

  function initPaths() {
    const list = $('#pathOptions');
    if (!list) return;

    const fromUrl = Number(new URLSearchParams(window.location.search).get('id'));
    const fromUrlIsPath = pathsList().some((p) => p.id === fromUrl);
    const first = pathsList()[0];
    selectedPathId = fromUrlIsPath ? fromUrl : (first ? first.id : null);

    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-path-id]');
      if (btn) selectPath(Number(btn.dataset.pathId));
    });

    $('#stepList').addEventListener('click', (e) => {
      const up = e.target.closest('[data-step-up]');
      const down = e.target.closest('[data-step-down]');
      const remove = e.target.closest('[data-step-remove]');
      if (up) moveStep(Number(up.dataset.stepUp), -1);
      if (down) moveStep(Number(down.dataset.stepDown), 1);
      if (remove) removeStep(Number(remove.dataset.stepRemove));
    });

    $('#addStepBtn').addEventListener('click', () => {
      const value = Number($('#addStep').value);
      if (value) addStep(value);
    });

    $('#pathName').addEventListener('input', (e) => {
      const path = getContent(selectedPathId);
      if (!path) return;
      path.title = e.target.value.trim() || 'Untitled path';
      renderPathList();
    });

    $('#savePath').addEventListener('click', savePathOrder);
    $('#newPathBtn').addEventListener('click', createPath);

    selectPath(selectedPathId);
  }

  /* ---------- 11. ROLES AND PERMISSIONS ---------- */

  function renderRoleCounts() {
    $$('[data-role-count]').forEach((el) => {
      el.textContent = USERS.filter((u) => u.role === el.dataset.roleCount).length;
    });
  }

  function permCell(p, role) {
    const locked = Boolean(p.lockAdmin && role === 'admin');
    const checked = draftPerms[p.key][role] ? ' checked' : '';
    const disabled = locked ? ' disabled' : '';
    const title = locked ? ' title="Required: administrators must keep this"' : '';
    return `<td class="center-cell"><input type="checkbox" data-perm-key="${p.key}" data-perm-role="${role}"` +
      `${checked}${disabled}${title} aria-label="${ROLE_NAMES[role]}: ${escapeHtml(p.label)}" /></td>`;
  }

  function updatePermBar() {
    const bar = $('#permBar');
    if (!bar) return;
    bar.hidden = JSON.stringify(draftPerms) === JSON.stringify(savedPerms);
  }

  function renderPermMatrix() {
    const body = $('#permBody');
    if (!body) return;
    body.innerHTML = PERMISSIONS.map((p) =>
      `<tr><td>${escapeHtml(p.label)}</td>${permCell(p, 'admin')}${permCell(p, 'author')}</tr>`
    ).join('');
    updatePermBar();
  }

  function initRoles() {
    const matrix = $('#permBody');
    if (!matrix) return;

    renderPermMatrix();

    matrix.addEventListener('change', (e) => {
      const input = e.target;
      if (!input.matches('[data-perm-key]')) return;
      draftPerms[input.dataset.permKey][input.dataset.permRole] = input.checked;
      updatePermBar();
    });

    $('#permSave').addEventListener('click', () => {
      savedPerms = clone(draftPerms);
      logActivity('Updated permissions', 'Access permissions', 'Access');
      saveDemo();
      updatePermBar();
      showToast('Demo: permissions saved in this browser. They do not change what is shown on screen yet.');
    });

    $('#permDiscard').addEventListener('click', () => {
      draftPerms = clone(savedPerms);
      renderPermMatrix();
    });

  }

  /* ---------- 12. REPORTS ---------- */

  function renderReportCards() {
    const cards = $('#reportCards');
    if (!cards) return;
    cards.innerHTML = REPORT_TYPES.map((r) => `
      <article class="card">
        <div class="stat-top">
          <span class="icon-tile"><span class="material-symbols-outlined" aria-hidden="true">${REPORT_ICONS[r.id]}</span></span>
          <span class="pill">${r.formats.join(' / ')}</span>
        </div>
        <h3 class="card-title">${escapeHtml(r.name)}</h3>
        <p class="card-text">${escapeHtml(r.desc)}</p>
        <button class="btn btn-secondary btn-sm" type="button" data-quick-report="${r.id}">Generate</button>
      </article>`).join('');
  }

  function renderReportSelects() {
    const type = $('#repType');
    const range = $('#repRange');
    if (!type || !range) return;
    type.innerHTML = REPORT_TYPES.map((r) => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('');
    range.innerHTML = RANGES.map((r) => `<option value="${r.value}"${r.value === '30' ? ' selected' : ''}>${r.label}</option>`).join('');
    renderFormatOptions();
  }

  function renderFormatOptions() {
    const format = $('#repFormat');
    const type = REPORT_TYPES.find((r) => r.id === $('#repType').value);
    if (!format || !type) return;
    format.innerHTML = type.formats.map((f) => `<option>${f}</option>`).join('');
  }

  function renderExports() {
    const body = $('#exportBody');
    if (!body) return;

    body.innerHTML = EXPORTS.length
      ? EXPORTS.map((x) => `
        <tr>
          <td class="cell-title">${escapeHtml(x.report)}</td>
          <td class="cell-sub">${escapeHtml(x.period)}</td>
          <td><span class="role-tag">${escapeHtml(x.format)}</span></td>
          <td class="cell-sub">${escapeHtml(x.by)}</td>
          <td class="cell-sub">${escapeHtml(x.created)}</td>
          <td><span class="status approved">Ready (demo)</span></td>
          <td class="cell-actions">
            <button class="btn btn-secondary btn-sm" type="button"
                    data-report="${escapeHtml(x.report)}" data-format="${escapeHtml(x.format)}">Download</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="empty-cell">No exports yet. Generate a report to add it here.</td></tr>';
  }

  function createExport(typeId, rangeValue, format) {
    const type = REPORT_TYPES.find((r) => r.id === typeId);
    if (!type) return;
    const range = RANGES.find((r) => r.value === rangeValue) || RANGES[1];

    EXPORTS.unshift({
      id: Date.now(), report: type.name, period: range.label,
      format: format || type.formats[0], by: currentName(), created: nowLabel()
    });
    if (EXPORTS.length > 50) EXPORTS.length = 50;

    logActivity('Exported report', `${type.name} (${format || type.formats[0]})`, 'Access');
    saveDemo();
    renderExports();
    showToast(`Demo: "${type.name}" was added to export history. No file is created yet.`);
  }

  function initReports() {
    const cards = $('#reportCards');
    if (!cards) return;

    renderReportCards();
    renderReportSelects();
    renderExports();

    $('#repType').addEventListener('change', renderFormatOptions);

    $('#reportForm').addEventListener('submit', (e) => {
      e.preventDefault();
      createExport($('#repType').value, $('#repRange').value, $('#repFormat').value);
    });

    cards.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-report]');
      if (!btn) return;
      const type = REPORT_TYPES.find((r) => r.id === btn.dataset.quickReport);
      if (type) createExport(type.id, $('#repRange').value, type.formats[0]);
    });
  }

  /* ---------- 13. PLATFORM ACTIVITY ---------- */

  function renderActivity() {
    const body = $('#actBody');
    if (!body) return;

    const query = searchQuery();
    const category = $('#actCategory')?.value || 'all';

    const rows = ACTIVITY.filter((a) =>
      (category === 'all' || a.category === category) &&
      (!query || [a.user, a.action, a.target].join(' ').toLowerCase().includes(query))
    );

    setText('actCount', `${rows.length} of ${ACTIVITY.length} events`);

    const stats = {
      total: ACTIVITY.length,
      today: ACTIVITY.filter((a) => /^(Today|Just now)/.test(a.time)).length,
      logins: ACTIVITY.filter((a) => a.action === 'Signed in').length,
      failed: ACTIVITY.filter((a) => a.action.startsWith('Failed')).length
    };
    $$('[data-act-stat]').forEach((el) => { el.textContent = stats[el.dataset.actStat]; });

    body.innerHTML = rows.length
      ? rows.map((a) => `
        <tr>
          <td><span class="feed-time">${escapeHtml(a.time)}</span></td>
          <td class="cell-title">${escapeHtml(a.user)}</td>
          <td>${escapeHtml(a.action)}</td>
          <td class="cell-sub">${escapeHtml(a.target)}</td>
          <td><span class="role-tag">${escapeHtml(a.category)}</span></td>
        </tr>`).join('')
      : '<tr><td colspan="5" class="empty-cell">No events match these filters.</td></tr>';
  }

  /* ---------- 14. ROLE RULES AND TABS ---------- */

  // Administrators review content but do not write it. Authors write it.
  // Form controls are locked for administrators; buttons use the author-only class.
  function applyRoleRules() {
    const isAdmin = document.body.dataset.role !== 'author';
    const controls = [
      'cType', 'cTitle', 'cPath', 'cDifficulty', 'cSummary', 'cBody', 'cCode',
      'pathName', 'addStep'
    ];
    controls.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = isAdmin;
    });
    const notice = document.getElementById('adminReadonlyNote');
    if (notice) notice.hidden = !isAdmin;
  }

  // Users page: switch between the Accounts and Permissions tabs
  function initUserTabs() {
    const tabs = $$('[data-user-tab]');
    if (!tabs.length) return;

    function show(name) {
      tabs.forEach((tab) => {
        const selected = tab.dataset.userTab === name;
        tab.classList.toggle('active', selected);
        tab.setAttribute('aria-selected', String(selected));
      });
      $$('[data-user-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.userPanel !== name;
      });
    }

    tabs.forEach((tab) => tab.addEventListener('click', () => show(tab.dataset.userTab)));
    show('accounts');
  }

  /* ---------- 14. SHARED INTERACTIONS ---------- */

  // Redraws every table, count and list that depends on the search box or filters
  function refreshAll() {
    renderUsers();
    renderContent();
    renderContentStats();
    renderCounts();
    renderQueue();
    renderDecided();
    renderActivity();
    renderRoleCounts();
    renderPathList();
  }

  // Mobile sidebar drawer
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

  // Demo role switch: changes body[data-role], which shows or hides .admin-only and .author-only
  function initRoleSwitch() {
    const select = $('#roleSwitch');
    if (!select) return;

    document.body.dataset.role = select.value;
    select.addEventListener('change', () => {
      document.body.dataset.role = select.value;
      applyRoleRules();
      showToast(`Demo: now viewing as ${select.value === 'admin' ? 'Administrator' : 'Content Author'}.`);
    });
  }

  // Dashboard time range tabs (demo only)
  function initRangeTabs() {
    $$('[data-range]').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('[data-range]').forEach((t) => {
          const selected = t === tab;
          t.classList.toggle('active', selected);
          t.setAttribute('aria-pressed', String(selected));
        });
        showToast(`Demo: showing the last ${tab.dataset.range} days. Real figures come from the backend.`);
      });
    });
  }

  // Sidebar "Reset demo data": clears saved changes and reloads the starting data
  function initResetDemo() {
    $('#resetDemo')?.addEventListener('click', () => {
      try { localStorage.removeItem(STORE_KEY); } catch (err) { /* nothing to clear */ }
      window.location.reload();
    });
  }

  // One listener handles buttons that are created by JavaScript later
  function initDelegatedClicks() {
    document.addEventListener('click', (e) => {
      const report = e.target.closest('[data-report]');
      if (report) {
        showToast(`Demo: "${report.dataset.report}" export as ${report.dataset.format || 'CSV'} is not connected yet. Nothing was downloaded.`);
        return;
      }

      const dashEdit = e.target.closest('[data-user-action="edit"]');
      if (dashEdit) {
        showToast(`Demo: editing ${dashEdit.dataset.name} opens the user form on the User Management page.`);
        return;
      }

      const userEdit = e.target.closest('[data-user-edit]');
      if (userEdit) {
        openUserModal(Number(userEdit.dataset.userEdit));
        return;
      }

      const userToggle = e.target.closest('[data-user-toggle]');
      if (userToggle) {
        toggleUser(Number(userToggle.dataset.userToggle));
        return;
      }

      const approve = e.target.closest('[data-q-approve]');
      if (approve) {
        decideContent(Number(approve.dataset.qApprove), 'approved');
        return;
      }

      const reject = e.target.closest('[data-q-reject]');
      if (reject) {
        decideContent(Number(reject.dataset.qReject), 'rejected');
        return;
      }

      const archive = e.target.closest('[data-content-archive]');
      if (archive) {
        showToast('Demo: archiving hides this item from learners. Nothing was changed.');
      }
    });
  }

  // Search box and filter dropdowns on the list pages
  function initFilters() {
    $('#globalSearch')?.addEventListener('input', refreshAll);
    ['statusFilter', 'roleFilter', 'contentStatus', 'actCategory'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', refreshAll);
    });
  }

  /* ---------- 15. START ---------- */

  document.addEventListener('DOMContentLoaded', () => {
    loadDemo();

    initSidebar();
    initRoleSwitch();
    initRangeTabs();
    initResetDemo();
    initDelegatedClicks();
    initFilters();
    initContentTabs();
    initUserModal();
    initEditor();
    initPaths();
    initRoles();
    initReports();
    initUserTabs();

    renderChart();
    renderPaths();
    renderFeed();
    refreshAll();
    applyRoleRules();
  });
})();
