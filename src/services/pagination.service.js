const PAGE_SIZE = 20;

// Turns "3", "abc" or nothing into a valid page number (1 or higher)
function parsePage(value) {
  const page = Number.parseInt(value, 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

// Values for the SQL LIMIT and OFFSET clauses
function getPagination(rawPage, pageSize = PAGE_SIZE) {
  const page = parsePage(rawPage);
  return { page, pageSize, limit: pageSize, offset: (page - 1) * pageSize };
}

// Information the page needs to draw "Page 2 of 5"
function buildPageInfo({ page, pageSize, total }) {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

module.exports = { PAGE_SIZE, getPagination, buildPageInfo };
