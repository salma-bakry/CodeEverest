// The three role names stored in the `roles` table (see database/seed.sql)
const ROLES = Object.freeze({
  STUDENT: 'student',
  AUTHOR: 'content_author',
  ADMIN: 'administrator',
});

const ROLE_LIST = Object.freeze(Object.values(ROLES));

module.exports = { ROLES, ROLE_LIST };
