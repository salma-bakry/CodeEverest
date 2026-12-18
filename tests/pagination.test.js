const { PAGE_SIZE, getPagination, buildPageInfo } = require('../src/services/pagination.service');

describe('pagination.service', () => {
  test('M5-UT-07 page size is 20 users', () => {
    expect(PAGE_SIZE).toBe(20);
  });

  test('M5-UT-08 page 3 starts after 40 rows', () => {
    expect(getPagination('3')).toEqual({ page: 3, pageSize: 20, limit: 20, offset: 40 });
  });

  test('M5-UT-09 missing, negative or text page numbers fall back to page 1', () => {
    expect(getPagination(undefined).page).toBe(1);
    expect(getPagination('-4').page).toBe(1);
    expect(getPagination('abc').page).toBe(1);
  });

  test('M5-UT-10 total pages is at least 1 even when there are no users', () => {
    expect(buildPageInfo({ page: 1, pageSize: 20, total: 0 }).totalPages).toBe(1);
  });

  test('M5-UT-11 45 users make 3 pages', () => {
    expect(buildPageInfo({ page: 1, pageSize: 20, total: 45 })).toEqual({
      page: 1, pageSize: 20, total: 45, totalPages: 3,
    });
  });
});
