/* ==========================================================================
   playground.js  |  Code Everest

   Challenges come from GET /api/playground/challenges. Python and JavaScript
   really run in the browser (see code-runner.js). C++ stays a demo in Free play:
   it only shows the text of simple cout lines.

   Sections:
     1. Shortcuts & element references
     2. Data (languages, starter code)
     3. State (what the page remembers)
     4. Editor (line numbers + syntax colors)
     5. C++ demo output
     6. Showing results (console, tests, feedback)
     7. Run / Submit / Reset
     8. Switching mode, language, challenge
     9. AI tutor chat
    10. Start-up
   ========================================================================== */

(function () {
  'use strict'; // makes JS stricter so silly mistakes show up as errors

  /* ---------- 1. Shortcuts & element references ---------- */

  // Short way to write document.getElementById("...")
  const $ = (id) => document.getElementById(id);

  // Grab every element we need ONCE, so we don't search the page again and again
  const el = {
    workspace: $('workspace'),
    modeTabs: $('modeTabs'),
    challengeSelect: $('challengeSelect'),
    challengeTitle: $('challengeTitle'),
    challengeDifficulty: $('challengeDifficulty'),
    challengeText: $('challengeText'),
    exampleInput: $('exampleInput'),
    exampleOutput: $('exampleOutput'),
    languageSelect: $('languageSelect'),
    fileName: $('fileName'),
    runBtn: $('runBtn'),
    submitBtn: $('submitBtn'),
    resetBtn: $('resetBtn'),
    lineNumbers: $('lineNumbers'),
    codeHighlight: $('codeHighlight'),
    codeEditor: $('codeEditor'),
    consoleMeta: $('consoleMeta'),
    consoleExit: $('consoleExit'),
    consoleOutput: $('consoleOutput'),
    testSummary: $('testSummary'),
    testList: $('testList'),
    feedbackPanel: $('feedbackPanel'),
    feedbackIcon: $('feedbackIcon'),
    feedbackLabel: $('feedbackLabel'),
    feedbackText: $('feedbackText'),
    chatLog: $('chatLog'),
    chatInput: $('chatInput'),
    sendBtn: $('sendBtn')
  };

  // The <code> tag inside the colored layer (that's where the colored text goes)
  const codeTag = el.codeHighlight.querySelector('code');

  // Remember the normal Run button content so we can put it back after "Running…"
  const RUN_HTML = el.runBtn.innerHTML;


  /* ---------- 2. Data ---------- */
  // key in the language list -> name in the database and the file name
  const LANGUAGES = {
    python: { name: 'Python', file: 'main.py' },
    javascript: { name: 'JavaScript', file: 'main.js' },
    cpp: { name: 'C++', file: 'main.cpp' }
  };

  // All published challenges: { id, language, title, instructions, difficulty, kind, starterCode,
  //   exampleInput, exampleOutput, xp, hints, tests: [{ id, input, expected, hidden }], solved, lastCode }
  let challenges = [];

  // Starter code for Free play mode (no challenge)
  const FREE_STARTER = {
    python: '# Free play: write anything you like.\nprint("Hello, Code Everest!")\nprint("Edit me and press Run code.")\n',
    javascript: '// Free play: write anything you like.\nconsole.log("Hello, Code Everest!");\nconsole.log("Edit me and press Run code.");\n',
    cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, Code Everest!" << endl;\n    return 0;\n}\n'
  };

  // Words that get the "keyword" color, per language
  const KEYWORDS = {
    python: new Set(['def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'import', 'from', 'class', 'True', 'False', 'None', 'pass', 'break', 'continue']),
    javascript: new Set(['function', 'return', 'if', 'else', 'for', 'while', 'do', 'const', 'let', 'var', 'of', 'in', 'new', 'class', 'extends', 'true', 'false', 'null', 'undefined', 'break', 'continue', 'switch', 'case', 'throw', 'try', 'catch', 'typeof', 'this', 'async', 'await']),
    cpp: new Set(['int', 'bool', 'string', 'vector', 'double', 'float', 'char', 'void', 'return', 'if', 'else', 'for', 'while', 'true', 'false', 'using', 'namespace', 'std', 'const', 'auto', 'cout', 'cin', 'endl'])
  };

  // Icon shown on the feedback panel for each type
  const FEEDBACK_ICONS = { info: 'info', hint: 'lightbulb', error: 'error', success: 'check_circle' };


  /* ---------- 3. State ---------- */
  let mode = 'practice';       // 'practice' or 'free'
  let lang = 'python';         // 'python', 'javascript' or 'cpp'
  let challengeId = null;      // which challenge is open
  let busy = false;            // true while code is running
  let lastResult = null;       // 'ok', or what went wrong in the last run (the chat uses it)

  const savedCode = {};        // keeps the student's code for each challenge + language
  const hintCount = {};        // how many hints were already shown for each challenge

  const challenge = () => challenges.find((c) => c.id === challengeId);
  const challengesOf = (key) => challenges.filter((c) => c.language === LANGUAGES[key].name);
  const codeKey = () => (mode === 'free' ? 'free' : challengeId) + ':' + lang;
  const starter = () => (mode === 'free' ? FREE_STARTER[lang] : challenge().starterCode || '');
  const plain = (text) => String(text || '').replace(/`|\*\*/g, '');   // text without `code` and **bold** marks


  /* ---------- 4. Editor ---------- */

  // Makes text safe to put inside HTML (so "<" in code isn't read as a tag)
  function esc(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Colors the code: wraps comments, strings, numbers, keywords and function
  // names in <span class="tok-..."> (colors are defined in playground.css).
  function highlight(code) {
    // One regex finds all the "interesting" pieces. Everything else stays plain.
    const regex = lang === 'python'
      ? /(?<com>#.*)|(?<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<num>\b\d+(?:\.\d+)?\b)|(?<word>[A-Za-z_]\w*)/g
      : /(?<com>\/\/.*)|(?<pre>#\s*include)|(?<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(?<num>\b\d+(?:\.\d+)?\b)|(?<word>[A-Za-z_]\w*)/g;

    let out = '';
    let last = 0; // where the previous match ended
    let m;

    while ((m = regex.exec(code)) !== null) {
      out += esc(code.slice(last, m.index)); // plain text before this match
      const text = esc(m[0]);
      const g = m.groups;

      if (g.com) out += '<span class="tok-com">' + text + '</span>';
      else if (g.pre) out += '<span class="tok-kw">' + text + '</span>';
      else if (g.str) out += '<span class="tok-str">' + text + '</span>';
      else if (g.num) out += '<span class="tok-num">' + text + '</span>';
      else if (KEYWORDS[lang].has(m[0])) out += '<span class="tok-kw">' + text + '</span>';
      else if (code[m.index + m[0].length] === '(') out += '<span class="tok-fn">' + text + '</span>'; // word followed by "(" = function
      else out += text;

      last = m.index + m[0].length;
    }
    return out + esc(code.slice(last)); // plain text after the last match
  }

  // Redraws the colored layer and the line numbers from what's in the textarea
  function refreshEditor() {
    const value = el.codeEditor.value;

    // The extra "\n" keeps the last line lined up with the textarea
    codeTag.innerHTML = highlight(value) + '\n';

    // Line numbers: 1, 2, 3 ... one per line of code
    const count = value.split('\n').length;
    let numbers = '';
    for (let i = 1; i <= count; i++) numbers += i + (i < count ? '\n' : '');
    el.lineNumbers.textContent = numbers;

    syncScroll();
  }

  // Keeps the colored layer and line numbers scrolled with the textarea
  function syncScroll() {
    el.codeHighlight.scrollTop = el.codeEditor.scrollTop;
    el.codeHighlight.scrollLeft = el.codeEditor.scrollLeft;
    el.lineNumbers.scrollTop = el.codeEditor.scrollTop;
  }

  // Every time the student types: save the code and redraw the colors
  el.codeEditor.addEventListener('input', () => {
    savedCode[codeKey()] = el.codeEditor.value;
    refreshEditor();
  });
  el.codeEditor.addEventListener('scroll', syncScroll);

  el.codeEditor.addEventListener('keydown', (e) => {
    // Tab inserts 4 spaces instead of jumping out of the editor
    if (e.key === 'Tab') {
      e.preventDefault();
      el.codeEditor.setRangeText('    ', el.codeEditor.selectionStart, el.codeEditor.selectionEnd, 'end');
      el.codeEditor.dispatchEvent(new Event('input')); // tell the editor the text changed
    }
    // Ctrl + Enter (or Cmd + Enter on Mac) runs the code
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run(false);
    }
  });

  // Puts the right code in the editor: what was typed here, the last submission, or the starter
  function loadCode() {
    const saved = savedCode[codeKey()] ?? (mode === 'practice' ? challenge().lastCode ?? undefined : undefined);
    el.codeEditor.value = saved !== undefined ? saved : starter();
    el.fileName.textContent = LANGUAGES[lang].file;
    el.codeEditor.scrollTop = 0;
    el.codeEditor.scrollLeft = 0;
    refreshEditor();
  }


  /* ---------- 5. C++ demo output (the code is never executed) ---------- */

  // Finds the text inside simple cout << "..." lines
  function demoOutput(code) {
    return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').split('\n')
      .filter((line) => line.includes('cout'))
      .map((line) => [...line.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join(''))
      .filter(Boolean);
  }


  /* ---------- 6. Showing results ---------- */

  // Updates the AI feedback box (type = info | hint | error | success)
  function setFeedback(type, label, text) {
    el.feedbackPanel.dataset.type = type;       // CSS changes the color from this
    el.feedbackIcon.textContent = FEEDBACK_ICONS[type];
    el.feedbackLabel.textContent = label;
    el.feedbackText.textContent = text;
  }

  // Writes lines into the Output box. Each line is [text, cssClass]
  function showConsole(lines, meta, exitText, exitClass) {
    el.consoleOutput.textContent = '';
    lines.forEach(([text, cls]) => {
      const div = document.createElement('div');
      div.className = cls || '';
      div.textContent = text;
      el.consoleOutput.appendChild(div);
    });
    el.consoleMeta.textContent = meta;
    el.consoleExit.textContent = exitText;
    el.consoleExit.className = 'console-exit fc' + (exitClass ? ' ' + exitClass : '');
  }

  // Draws the test list. results = null (not run) or a Map of test id -> passed.
  // Hidden tests are only checked by Submit, so they stay "Not run" before that.
  function showTests(results) {
    if (mode !== 'practice') return;
    el.testList.textContent = '';

    challenge().tests.forEach((test) => {
      // Default look = "not run yet"
      let cls = 'idle', icon = 'radio_button_unchecked', status = 'Not run';
      if (results?.has(test.id)) {
        const passed = results.get(test.id);
        cls = passed ? 'pass' : 'fail';
        icon = passed ? 'check_circle' : 'cancel';
        status = passed ? 'Passed' : 'Failed';
      } else if (test.hidden) {
        status = 'On submit';
      }

      // Build one row: icon | name | expected | status
      const li = document.createElement('li');
      li.className = 'test ' + cls;
      [
        ['material-symbols-outlined test-icon', icon],
        ['test-name fc', test.hidden ? 'Hidden test' : test.input],
        ['test-expected fc', test.hidden ? '' : 'Expected: ' + test.expected],
        ['test-status fc', status]
      ].forEach(([className, text]) => {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        li.appendChild(span);
      });
      el.testList.appendChild(li);
    });

    // The small pill next to the "Test cases" title
    if (results) {
      const passed = [...results.values()].filter(Boolean).length;
      el.testSummary.textContent = passed + '/' + results.size + ' passed';
      el.testSummary.className = 'pill ' + (passed === results.size ? 'pass' : 'fail');
    } else {
      el.testSummary.textContent = challenge().solved ? 'Solved' : 'Not run yet';
      el.testSummary.className = 'pill' + (challenge().solved ? ' pass' : '');
    }
  }

  // Puts output, tests and feedback back to "nothing run yet"
  function clearOutput() {
    showConsole([['>>> Press “Run code” to see the result.']], 'stdout • idle', '—', '');
    showTests(null);
    setFeedback('info', 'Code feedback', 'Run your code and I will give you a hint or explain any error.');
    lastResult = null;
  }


  /* ---------- 7. Run / Submit / Reset ---------- */

  async function run(isSubmit) {
    if (busy) return; // ignore clicks while a run is already happening
    busy = true;
    el.runBtn.classList.add('is-running');
    el.runBtn.innerHTML = 'Running…';
    const status = (text) => showConsole([[text, 'out-muted']], 'stdout • running', '…', '');
    status('Running…');

    try {
      if (lang === 'cpp') runDemo();
      else if (mode === 'practice') await runTests(isSubmit, status);
      else await runFree(status);
    } catch (err) {
      showConsole([[err.message, 'out-err']], 'stdout', 'Error', 'err');
      setFeedback('error', 'Something went wrong', err.message);
    }

    // Put the Run button back to normal
    el.runBtn.classList.remove('is-running');
    el.runBtn.innerHTML = RUN_HTML;
    busy = false;
  }

  // What the program printed, and its error if there was one
  function outputLines({ output, error }) {
    const lines = output ? output.split('\n').map((line) => [line || ' ']) : [];
    if (error) lines.push([error, 'out-err']);
    return lines;
  }

  function runDemo() {
    const output = demoOutput(el.codeEditor.value);
    const lines = [['[demo] C++ cannot run in the browser. Showing the text from your cout lines.', 'out-muted']];
    if (output.length) output.forEach((text) => lines.push([text]));
    else lines.push(['(No cout line with text found, so there is nothing to show.)', 'out-muted']);
    showConsole(lines, 'stdout • demo', 'Demo', '');
    setFeedback('info', 'Demo output', 'C++ code is not executed here. Choose Python or JavaScript to run real code.');
    lastResult = 'ok';
  }

  async function runFree(onStatus) {
    const result = await codeRunner.run({ language: LANGUAGES[lang].name, code: el.codeEditor.value, onStatus });
    const lines = outputLines(result);
    if (!lines.length) lines.push(['(The code ran, but it printed nothing.)', 'out-muted']);
    showConsole(lines, 'stdout', result.error ? 'Error' : 'Finished', result.error ? 'err' : 'ok');
    lastResult = result.error || 'ok';
    if (result.error) setFeedback('error', 'Your code has an error', result.error);
    else setFeedback('success', 'It works', 'Your code ran without errors.');
  }

  async function runTests(isSubmit, onStatus) {
    const current = challenge();
    const code = el.codeEditor.value;
    const tests = isSubmit ? current.tests : current.tests.filter((t) => !t.hidden);
    const result = await codeRunner.run({ language: current.language, code, calls: tests.map((t) => t.input), onStatus });
    const outputs = tests.map((t, i) => ({ testId: t.id, ...result.results[i] }));

    // Run checks the visible tests here. Submit lets the server decide about all of them.
    let reward = null;
    let passed = new Map(tests.map((t, i) => [t.id, outputs[i].output === t.expected]));
    if (isSubmit) {
      reward = await api.post('/playground/challenges/' + current.id + '/submissions', {
        code, outputs: outputs.map(({ testId, output }) => ({ testId, output: output ?? null }))
      });
      passed = new Map(reward.results.map((r) => [r.testId, r.passed]));
    }

    const lines = outputLines(result);
    tests.forEach((t, i) => {
      const name = 'Test ' + (i + 1) + (t.hidden ? ' (hidden)' : ': ' + t.input);
      if (passed.get(t.id)) lines.push(['✓ ' + name + ' passed', 'out-ok']);
      else {
        const got = outputs[i].error || (outputs[i].output === undefined || outputs[i].output === null ? 'no result' : outputs[i].output);
        lines.push(['✗ ' + name + ' failed' + (t.hidden || result.error ? '' : '. Expected: ' + t.expected + '  Got: ' + got), 'out-err']);
      }
    });
    const count = [...passed.values()].filter(Boolean).length;
    const ok = count === tests.length;
    showConsole(lines, 'stdout', count + '/' + tests.length + ' passed', ok ? 'ok' : 'err');
    showTests(passed);
    lastResult = ok ? 'ok' : result.error || outputs.map((o) => o.error).find(Boolean) || 'fail';

    if (ok && isSubmit) {
      current.solved = true;
      current.lastCode = code;
      fillChallengeList();
      const extra = reward.achievements.map((a) => ' Achievement earned: ' + a.title + '.').join('')
        + (reward.pathFinished ? ' You reached the summit! Your certificate is on the Progress page.' : '');
      setFeedback('success', 'Challenge solved', (reward.xp ? '+' + reward.xp + ' XP.' : 'You solved this one before, so there is no new XP.') + extra + ' Pick the next challenge from the list above.');
      if (reward.xp) api.fillHeader();
    } else if (ok) setFeedback('success', 'Looking good', 'The visible tests pass. Press Submit to check the hidden tests and finish this challenge.');
    else if (lastResult !== 'fail') setFeedback('error', 'Your code has an error', lastResult);
    else setFeedback('hint', 'Not there yet', 'Compare the expected result with what your function returns, or ask me for a hint.');
  }

  el.runBtn.addEventListener('click', () => run(false));
  el.submitBtn.addEventListener('click', () => run(true));

  // Reset = back to the starter code
  el.resetBtn.addEventListener('click', () => {
    if (busy) return;
    savedCode[codeKey()] = starter();
    loadCode();
    clearOutput();
  });


  /* ---------- 8. Switching mode, language, challenge ---------- */

  // Fills the list with the challenges of the chosen language
  function fillChallengeList() {
    el.challengeSelect.innerHTML = challengesOf(lang).map((c, i) =>
      '<option value="' + c.id + '">' + (i + 1) + '. ' + api.escapeHtml(c.title) + (c.solved ? ' ✓' : '') + '</option>').join('');
    if (challengeId) el.challengeSelect.value = challengeId;
  }

  // Fills the challenge card (title, difficulty, text, examples)
  function showChallenge() {
    const c = challenge();
    el.challengeTitle.textContent = c.title;
    el.challengeDifficulty.textContent = c.difficulty.charAt(0).toUpperCase() + c.difficulty.slice(1) + ' · ' + c.xp + ' XP';
    el.challengeDifficulty.className = 'pill difficulty ' + c.difficulty;
    el.challengeText.innerHTML = api.formatText(c.instructions).replace(/<code>/g, '<code class="inline">');
    el.exampleInput.textContent = c.exampleInput || '';
    el.exampleOutput.textContent = c.exampleOutput || '';
  }

  function setMode(next) {
    mode = next;
    el.workspace.dataset.mode = mode;           // CSS hides/shows the practice-only parts
    el.modeTabs.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.mode === mode);
      t.setAttribute('aria-selected', String(t.dataset.mode === mode));
    });
  }

  // Opens a language. A language without challenges can only be used in Free play.
  function setLanguage(next) {
    lang = next;
    el.languageSelect.value = lang;
    const list = challengesOf(lang);
    if (!list.length) { setMode('free'); return; }
    if (challenge()?.language !== LANGUAGES[lang].name) challengeId = list.find((c) => !c.solved)?.id ?? list[0].id;
    fillChallengeList();
    showChallenge();
  }

  // Practice / Free play tabs
  el.modeTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (!tab || tab.dataset.mode === mode) return;

    savedCode[codeKey()] = el.codeEditor.value; // save the current code first
    setMode(tab.dataset.mode);
    if (mode === 'practice') {
      const ready = [lang, 'python', 'javascript'].find((key) => challengesOf(key).length);
      if (!ready) setMode('free');
      else setLanguage(ready);
    }
    loadCode();
    clearOutput();
  });

  // Language dropdown
  el.languageSelect.addEventListener('change', () => {
    savedCode[codeKey()] = el.codeEditor.value; // save under the OLD language first
    const wasPractice = mode === 'practice';
    setLanguage(el.languageSelect.value);
    loadCode();
    clearOutput();
    if (wasPractice && mode === 'free') setFeedback('info', 'Free play', 'There are no ' + LANGUAGES[lang].name + ' challenges yet, so you are in Free play.');
  });

  // Challenge dropdown
  el.challengeSelect.addEventListener('change', () => {
    savedCode[codeKey()] = el.codeEditor.value;
    challengeId = Number(el.challengeSelect.value);
    showChallenge();
    loadCode();
    clearOutput();
  });


  /* ---------- 9. AI tutor chat (ready-made answers, no real AI) ---------- */

  // Adds a chat bubble. who = 'user' or 'ai'
  function addMessage(who, text) {
    const row = document.createElement('div');
    row.className = 'chat-row ' + who;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = text;
    row.appendChild(bubble);
    el.chatLog.appendChild(row);
    el.chatLog.scrollTop = el.chatLog.scrollHeight; // scroll to the newest message
  }

  // Gives the next hint (each click shows a stronger one)
  function nextHint() {
    if (mode !== 'practice') {
      return 'Work in small steps: write one line, press Run code, and read the output before adding more.';
    }
    const hints = challenge().hints.map(plain);
    if (!hints.length) return 'Read the challenge again and start with the example input.';
    const n = hintCount[challengeId] || 0;
    const hint = hints[Math.min(n, hints.length - 1)];
    hintCount[challengeId] = n + 1;
    setFeedback('hint', 'Hint ' + Math.min(n + 1, hints.length) + ' of ' + hints.length, hint);
    return hint;
  }

  function explainError() {
    if (lastResult === null) return 'Press Run code first, then I can explain what happened.';
    if (lastResult === 'ok') return 'Nothing is wrong, your last run had no problems.';
    if (lastResult !== 'fail') return 'Python and JavaScript tell you the line and the problem. The last run said: ' + lastResult;
    return 'The tests did not pass. Re-read the challenge, then check that your function returns a value instead of only printing it.';
  }

  // Picks an answer by looking for words in the question
  function answerFor(question) {
    const q = question.toLowerCase();
    if (/hint|stuck|help/.test(q)) return nextHint();
    if (/error|bug|wrong|fail|why/.test(q)) return explainError();
    if (/improve|better|clean/.test(q)) return 'Use clear variable names and add a short comment above anything that is not obvious.';
    return 'I am a demo tutor with pre-written answers. Try one of the quick questions below.';
  }

  function ask(question) {
    const text = question.trim();
    if (!text) return;
    addMessage('user', text);
    setTimeout(() => addMessage('ai', answerFor(text)), 700); // small delay feels more natural
  }

  document.querySelectorAll('.chips .chip').forEach((chip) => {
    chip.addEventListener('click', () => ask(chip.dataset.q));
  });
  el.sendBtn.addEventListener('click', () => { ask(el.chatInput.value); el.chatInput.value = ''; });
  el.chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { ask(el.chatInput.value); el.chatInput.value = ''; }
  });


  /* ---------- 10. Start-up ---------- */

  // Tells the CSS to hide the plain textarea text and show the colored layer
  // (if this file fails to load, the editor still works, just without colors)
  el.codeEditor.closest('.editor-body').classList.add('highlight-on');

  api.get('/playground/challenges').then((data) => {
    challenges = data.challenges;
    const asked = challenges.find((c) => c.id === Number(new URLSearchParams(location.search).get('challenge')));
    const name = asked ? asked.language : data.language;
    if (asked) challengeId = asked.id;
    setLanguage(Object.keys(LANGUAGES).find((key) => LANGUAGES[key].name === name) || 'javascript');
    loadCode();
    clearOutput();
  }).catch((err) => {
    // Free play works without the server
    setMode('free');
    loadCode();
    clearOutput();
    setFeedback('error', 'Challenges could not be loaded', err.message);
  });
})();
