// Escapes % and _ so a search for "50%" matches that text only
function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

module.exports = { escapeLike };
