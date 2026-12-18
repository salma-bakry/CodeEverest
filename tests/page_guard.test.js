const { pageNameFrom, PAGE_RULES, HOME_PAGES } = require('../src/middleware/page_guard');
const { ROLES } = require('../src/config/roles');

describe('page_guard', () => {
  test('M5-UT-33 reads the page name from a /pages/ path', () => {
    expect(pageNameFrom('/pages/reports.html')).toBe('reports.html');
    expect(pageNameFrom('/css/global.css')).toBeNull();
  });

  test('M5-UT-34 admin pages are listed for administrators only', () => {
    expect(PAGE_RULES['reports.html']).toEqual([ROLES.ADMIN]);
  });

  test('M5-UT-35 content pages are open to administrators and content authors', () => {
    expect(PAGE_RULES['content-editor.html']).toEqual([ROLES.ADMIN, ROLES.AUTHOR]);
  });

  test('M5-UT-36 each role has a home page to send users to', () => {
    expect(HOME_PAGES[ROLES.STUDENT]).toBe('/pages/dashboard.html');
    expect(HOME_PAGES[ROLES.ADMIN]).toBe('/pages/admin-dashboard.html');
  });

  test('M5-UT-37 an inherited name such as "constructor" is not treated as a protected page', () => {
    expect(Object.hasOwn(PAGE_RULES, 'constructor')).toBe(false);
  });
});
