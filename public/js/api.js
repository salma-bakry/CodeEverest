/* api.js - talks to the server. Load it before any script that needs data.
     const data = await api.get('/lessons');
     await api.post('/auth/login', { email, password });
   When something is wrong it throws an error with:
     error.message  text to show the user
     error.errors   problems per field, for example { email: '...' }
     error.status   the HTTP status (0 = the server could not be reached) */
(function () {
  const LOGIN_PAGE = '/pages/login.html';

  const ROLE_NAMES = { student: 'Student', content_author: 'Content Author', administrator: 'Administrator' };

  // A browser has one login for all its tabs. This tab remembers the account it was opened with,
  // and the server refuses its requests when another account has logged in since.
  let account = null;
  function rememberAccount(id) {
    if (!id || id === account) return;
    account = id;
    try { localStorage.setItem('ce-account', id); } catch (e) { /* the server still checks it */ }
  }

  async function request(method, path, body) {
    const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
    const entersAccount = path === '/auth/login' || path === '/auth/register';
    if (account && !entersAccount) headers['X-Account'] = account;
    let response;
    try {
      response = await fetch('/api' + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (e) {
      throw Object.assign(new Error('Could not reach the server. Check your connection and try again.'), { status: 0, errors: {} });
    }

    const data = await response.json().catch(() => ({}));
    if (data.otherAccount) showOtherAccount(data.otherAccount);
    else if (!entersAccount) rememberAccount(response.headers.get('X-Account'));
    if (response.ok) return data;

    // The login ended: go back to the login page
    if (response.status === 401 && !location.pathname.endsWith('/login.html')) location.href = LOGIN_PAGE;

    // Getting started is not finished yet
    if (data.onboarding && !location.pathname.endsWith('/onboarding.html')) location.href = '/pages/onboarding.html';

    const errors = data.errors || {};
    const message = data.message || Object.values(errors)[0] || 'Something went wrong. Please try again.';
    throw Object.assign(new Error(message), { status: response.status, errors });
  }

  async function logout() {
    try {
      await request('POST', '/auth/logout');
      localStorage.removeItem('ce-account');
    } catch (e) {
      if (document.getElementById('otherAccount')) return;  // the other account stays logged in
    }
    location.href = LOGIN_PAGE;
  }

  // Covers the page, so nothing can be done in the name of the wrong account
  function showOtherAccount({ fullName, role }) {
    if (document.getElementById('otherAccount')) return;
    const box = document.createElement('div');
    box.id = 'otherAccount';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'otherAccountTitle');
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:rgb(0 0 0/.65)';
    box.innerHTML = `
      <div style="max-width:440px;padding:24px;border-radius:12px;background:#161d1a;color:#e7efe9;border:1px solid #3c4a43;font:15px/1.6 Inter,sans-serif">
        <h2 id="otherAccountTitle" style="margin:0 0 8px;font-size:19px">Another account is logged in</h2>
        <p style="margin:0 0 8px">You are now logged in as <b>${escapeHtml(fullName)}</b> (${ROLE_NAMES[role] || 'User'}) in this browser. Reload to continue.</p>
        <p style="margin:0 0 16px;color:#a9b8af">To use two accounts at the same time, open one of them in a private window.</p>
        <button type="button" class="btn btn-primary">Reload</button>
      </div>`;
    const button = box.querySelector('button');
    button.onclick = () => location.reload();
    box.addEventListener('keydown', (e) => { if (e.key === 'Tab') e.preventDefault(); }); // there is only one button
    document.body.append(box);
    button.focus();
  }

  // Another tab logged in or out: ask the server who is logged in now
  function checkAccount() {
    let current = account;
    try { current = localStorage.getItem('ce-account'); } catch (e) { /* nothing to compare */ }
    if (account && current !== account) request('GET', '/auth/me').catch(() => { /* request() shows the notice */ });
  }
  window.addEventListener('storage', (e) => { if (e.key === 'ce-account') checkAccount(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAccount(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) checkAccount(); });

  // Makes text safe to put inside HTML
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  // Lesson text is saved as plain text. `code` and **bold** become HTML after escaping.
  // (one pass, so the ** operator inside `code` is not read as bold)
  const formatText = (value) => escapeHtml(value).replace(/`([^`]+)`|\*\*([^*]+)\*\*/g,
    (match, code, bold) => (code ? '<code>' + code + '</code>' : '<b>' + bold + '</b>'));

  window.api = {
    get: (path) => request('GET', path),
    post: (path, body = {}) => request('POST', path, body),
    put: (path, body = {}) => request('PUT', path, body),
    patch: (path, body = {}) => request('PATCH', path, body),
    del: (path) => request('DELETE', path),
    logout, escapeHtml, formatText, fillHeader, ROLE_NAMES
  };

  // Shows the real name, streak and XP in the page header
  async function fillHeader() {
    const avatars = document.querySelectorAll('#siteHeader .avatar');
    if (!avatars.length) return;
    const { user, xp, streak } = await request('GET', '/auth/me');
    avatars.forEach((avatar) => { avatar.textContent = user.fullName.trim()[0].toUpperCase(); avatar.title = user.fullName; });
    const pill = document.querySelector('#siteHeader .stat-pill');
    if (pill) {
      const part = (color, icon, text) => `<span><span class="material-symbols-outlined ${color}">${icon}</span>${text}</span>`;
      pill.innerHTML = part('text-tertiary', 'local_fire_department', streak + 'd') + part('text-secondary', 'bolt', xp.toLocaleString('en-US') + ' XP');
    }
  }
  fillHeader().catch(() => { /* the page shows its own message */ });

  // Every "Log out" button on every page
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-logout]')) { e.preventDefault(); logout(); }
  });
})();
