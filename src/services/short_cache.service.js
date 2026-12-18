// Remembers answers of the database for a few seconds, because every question to it takes time.
// Call forget() after a change, so this server never uses an old answer.
// (Another server that uses the same database notices the change after at most KEEP_MS.)
const KEEP_MS = 10 * 1000;
const MAX_ENTRIES = 1000;

function shortCache() {
  const entries = new Map(); // key -> { value, until }
  let changes = 0;           // a question that was asked before a change is not remembered

  function get(key) {
    const entry = entries.get(key);
    if (entry && entry.until > Date.now()) return entry.value;
    entries.delete(key);
    return undefined;
  }
  function set(key, value) {
    if (entries.size >= MAX_ENTRIES) entries.clear();
    entries.set(key, { value, until: Date.now() + KEEP_MS });
  }
  function forget(key) {
    changes += 1;
    entries.delete(key);
  }
  function forgetWhere(test) {
    changes += 1;
    entries.forEach(({ value }, key) => { if (test(value)) entries.delete(key); });
  }
  // Returns the remembered value, or loads it. Missing values (null) are not remembered.
  async function through(key, load) {
    const known = get(key);
    if (known !== undefined) return known;
    const before = changes;
    const value = await load();
    if (value != null && before === changes) set(key, value);
    return value;
  }
  return { get, set, forget, forgetWhere, through };
}

module.exports = { shortCache };
