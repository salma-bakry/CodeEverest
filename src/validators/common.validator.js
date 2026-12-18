// Turns a URL id such as "12" into the number 12. Returns null for anything else.
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = { parseId };
