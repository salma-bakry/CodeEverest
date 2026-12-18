/* code-runner.js - runs a student's code in the browser, in a separate worker.
   The page stays usable while the code runs, and code that never ends is stopped.

     const result = await codeRunner.run({ language: 'Python', code, calls: ['greet("Sam")'] });

     result.output   the printed text
     result.error    what went wrong, or null
     result.results  one { output, error } for each call
   Python needs about 10 MB the first time (Pyodide). onStatus(text) tells what is happening. */
(function () {
  const TIME_LIMIT = 5000;       // milliseconds a program may run
  const LOAD_LIMIT = 90000;      // milliseconds to download Python
  const MAX_OUTPUT = 20000;      // characters

  const STOPPED = 'Stopped after ' + TIME_LIMIT / 1000 + ' seconds. Is there a loop that never ends?';
  const RUNNABLE = ['Python', 'JavaScript'];
  let pythonWorker = null;

  // Waits for the messages of one run. The time limit starts when the worker says "ready".
  function listen(worker, onStop) {
    return new Promise((resolve) => {
      const output = [];
      let length = 0;
      let timer = 0;
      const finish = (error, results = []) => {
        clearTimeout(timer);
        worker.onmessage = worker.onerror = null;
        resolve({ output: output.join('\n'), error, results });
      };
      const stopAfter = (time, message) => {
        clearTimeout(timer);
        timer = setTimeout(() => { onStop(); finish(message); }, time);
      };

      stopAfter(LOAD_LIMIT, 'The code could not start. Check your connection and try again.');
      worker.onmessage = ({ data }) => {
        if (data.type === 'ready') stopAfter(TIME_LIMIT, STOPPED);
        if (data.type === 'output' && length < MAX_OUTPUT) {
          length += data.text.length;
          output.push(length < MAX_OUTPUT ? data.text : '… (the rest of the output is not shown)');
        }
        if (data.type === 'done') finish(data.error, data.results);
        if (data.type === 'failed') { onStop(); finish(data.error); }
      };
      worker.onerror = (e) => {
        e.preventDefault();
        onStop();
        finish((e.lineno ? 'Line ' + e.lineno + ': ' : '') + String(e.message || 'The code could not start.').replace(/^Uncaught /, ''));
      };
    });
  }

  function runPython(code, calls) {
    if (!pythonWorker) pythonWorker = new Worker('/js/python-worker.js');
    const worker = pythonWorker;
    const result = listen(worker, () => { worker.terminate(); pythonWorker = null; });
    worker.postMessage({ code, calls });
    return result;
  }

  // The helper code is kept on one line, so line numbers in error messages match the editor
  const JS_START = `
    const __post = self.postMessage.bind(self);
    const __text = (v) => {
      if (typeof v === 'string') return v;
      if (typeof v === 'object' && v !== null && !(v instanceof Error)) { try { return JSON.stringify(v); } catch (e) {} }
      return String(v);
    };
    const __print = (...values) => __post({ type: 'output', text: values.map(__text).join(' ') });
    self.console = { log: __print, info: __print, warn: __print, error: __print, table: __print };
    ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker']
      .forEach((name) => { try { Object.defineProperty(self, name, { value: undefined }); } catch (e) {} });
    __post({ type: 'ready' });`.replace(/\n\s*/g, ' ');

  function runJavaScript(code, calls) {
    const tests = calls.map((call) => `() => (${call})`).join(',\n');
    const end = `
      const __calls = [${tests}];
      self.console.log = () => {};
      const __results = __calls.map((call) => {
        try { return { output: __text(call()), error: null }; } catch (e) { return { output: null, error: String(e) }; }
      });
      setTimeout(() => __post({ type: 'done', error: null, results: __results }), 0);`;
    const url = URL.createObjectURL(new Blob([`${JS_START} (() => { ${code}\n;${end}\n})();`], { type: 'text/javascript' }));
    const worker = new Worker(url);
    return listen(worker, () => {}).finally(() => { worker.terminate(); URL.revokeObjectURL(url); });
  }

  window.codeRunner = {
    canRun: (language) => RUNNABLE.includes(language),
    async run({ language, code, calls = [], onStatus = () => {} }) {
      if (language === 'JavaScript') return runJavaScript(code, calls);
      if (language !== 'Python') throw new Error(language + ' cannot run in the browser yet.');
      onStatus(pythonWorker ? 'Running…' : 'Getting Python ready (only the first time)…');
      return runPython(code, calls);
    }
  };
})();
