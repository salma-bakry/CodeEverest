/* api.js - talks to the server. Load it before any script that needs data.
     const data = await api.get('/lessons');
     await api.post('/auth/login', { email, password });
   When something is wrong it throws an error with:
     error.message  text to show the user
     error.errors   problems per field, for example { email: '...' }
     error.status   the HTTP status (0 = the server could not be reached) */
(function () {
  const LOGIN_PAGE = '/pages/login.html';

  async function request(method, path, body) {
    let response;
    try {
      response = await fetch('/api' + path, {
        method,
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (e) {
      throw Object.assign(new Error('Could not reach the server. Check your connection and try again.'), { status: 0, errors: {} });
    }

    const data = await response.json().catch(() => ({}));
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
    try { await request('POST', '/auth/logout'); } catch (e) { /* go to the login page anyway */ }
    location.href = LOGIN_PAGE;
  }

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
    logout, escapeHtml, formatText, fillHeader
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
