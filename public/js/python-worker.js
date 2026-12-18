/* python-worker.js - Python in the browser, used by code-runner.js.
   Gets { code, calls } and answers with ready, output and done messages. */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';   // Python 3.12

const HELPERS = `
import contextlib, io, sys, traceback

def ce_explain(error):
    if isinstance(error, EOFError):
        return "input() does not work here. Put the value in a variable instead."
    line = getattr(error, "lineno", None) if isinstance(error, SyntaxError) else None
    if line is None:
        lines = [f.lineno for f in traceback.extract_tb(error.__traceback__) if f.filename == "main.py"]
        line = lines[-1] if lines else None
    text = getattr(error, "msg", None) if isinstance(error, SyntaxError) else str(error)
    message = type(error).__name__ + (": " + text if text else "")
    return f"Line {line}: {message}" if line else message

def ce_run(code, calls):
    # The "Reading files" lesson opens this file
    with open("notes.txt", "w") as notes:
        notes.write("Base Camp: 5364 m\\nCamp 1: 6065 m\\nCamp 2: 6400 m\\n")

    scope = {"__name__": "__main__"}
    try:
        exec(compile(code, "main.py", "exec"), scope)
    except SystemExit:
        pass
    except BaseException as error:
        return [ce_explain(error), []]
    finally:
        sys.stdout.flush()

    results = []
    for call in calls:
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                results.append([str(eval(call, scope)), None])
        except BaseException as error:
            results.append([None, ce_explain(error)])
    return [None, results]
`;

const python = (async () => {
  importScripts(PYODIDE + 'pyodide.js');
  const pyodide = await loadPyodide({ indexURL: PYODIDE });
  pyodide.setStdout({ batched: (text) => postMessage({ type: 'output', text }) });
  pyodide.setStderr({ batched: (text) => postMessage({ type: 'output', text }) });
  pyodide.setStdin({ stdin: () => null });
  pyodide.runPython(HELPERS);
  self.fetch = undefined;   // the student's code has no network
  return pyodide;
})();

onmessage = async ({ data }) => {
  let pyodide;
  try {
    pyodide = await python;
  } catch (e) {
    postMessage({ type: 'failed', error: 'Python could not be loaded. Check your connection and try again.' });
    return;
  }
  postMessage({ type: 'ready' });
  const result = pyodide.globals.get('ce_run')(data.code, pyodide.toPy(data.calls));
  const [error, results] = result.toJs();
  result.destroy();
  postMessage({
    type: 'done',
    error: error ?? null,
    results: results.map(([output, problem]) => ({ output: output ?? null, error: problem ?? null }))
  });
};
