// Creates an administrator account. Run in your own terminal: npm run create-admin
// The password is hidden while you type, and only its bcrypt hash is saved.
const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcrypt');
const db = require('../src/db');
const adminUsers = require('../src/models/admin_users.model');
const { ROLES } = require('../src/config/roles');
const { cleanUserInput, validateUserInput } = require('../src/validators/user_admin.validator');

let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});
const terminal = readline.createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = terminal[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  process.stdout.write(question);
  hidden = secret;
  const { value = '' } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return value;
}

async function main() {
  const fullName = await ask('Full name: ');
  const email = await ask('Email: ');
  const password = await ask('Password (hidden, at least 8 characters): ', { secret: true });
  const repeated = await ask('Password again: ', { secret: true });
  if (password !== repeated) throw new Error('The two passwords are different.');

  const input = cleanUserInput({ fullName, email, password, role: ROLES.ADMIN });
  const problems = Object.values(validateUserInput(input, { requirePassword: true }));
  if (problems.length) throw new Error(problems.join(' '));

  await adminUsers.create({
    fullName: input.fullName,
    email: input.email,
    passwordHash: await bcrypt.hash(input.password, 10),
    roleId: await adminUsers.findRoleId(ROLES.ADMIN),
  });
  console.log(`\nAdministrator created. Log in with ${input.email}`);
}

main()
  .catch((error) => {
    const message = error.code === 'ER_DUP_ENTRY' ? 'This email is already registered.' : error.message;
    console.error(`\nNot created: ${message}`);
    process.exitCode = 1;
  })
  .finally(() => { terminal.close(); return db.end(); });
