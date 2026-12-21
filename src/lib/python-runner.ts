// Runs Python in the browser with Pyodide, inside a Web Worker so that a slow
// or infinite loop can't freeze the page: runs that exceed the timeout kill
// the worker and a fresh one is started on the next run.
//
// Pyodide (~10 MB) is fetched from the CDN lazily, the first time a learner
// presses Run (or when an exercise scrolls into view), and only on pages that
// contain an <Exercise>.
import harness from './harness.py?raw';

export interface TestResult { name: string; passed: boolean; message: string }
export interface RunResult {
  ok: boolean;
  stdout: string;
  error: string | null;
  results: TestResult[];
  passed: number;
  total: number;
}

const WORKER_SRC = `
let pyReady = null;
let harnessLoaded = false;
const installed = new Set();
async function getPy(indexURL) {
  if (!pyReady) {
    importScripts(indexURL + 'pyodide.js');
    pyReady = loadPyodide({ indexURL });
  }
  return pyReady;
}
self.onmessage = async (e) => {
  const { id, type, indexURL, code, tests, packages, harness } = e.data;
  try {
    const py = await getPy(indexURL);
    if (type === 'init') { postMessage({ id, ok: true }); return; }
    const all = code + '\\n' + tests.map((t) => t.code).join('\\n');
    postMessage({ id, status: 'Loading packages…' });
    await py.loadPackagesFromImports(all);
    const extra = (packages || []).filter((p) => !installed.has(p));
    if (extra.length) {
      await py.loadPackage('micropip');
      const micropip = py.pyimport('micropip');
      await micropip.install(extra);
      extra.forEach((p) => installed.add(p));
    }
    if (!harnessLoaded) { py.runPython(harness); harnessLoaded = true; }
    postMessage({ id, status: 'Running…' });
    py.globals.set('__primer_payload', JSON.stringify({ code, tests }));
    const out = py.runPython('__primer_run(__primer_payload)');
    postMessage({ id, ok: true, result: JSON.parse(out) });
  } catch (err) {
    postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
`;

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void; onStatus?: (s: string) => void }>();

function spawn(indexURL: string) {
  const blob = new Blob([WORKER_SRC], { type: 'text/javascript' });
  const w = new Worker(URL.createObjectURL(blob));
  w.onmessage = (e) => {
    const { id, ok, status, result, error } = e.data;
    const p = pending.get(id);
    if (!p) return;
    if (status) return p.onStatus?.(status);
    pending.delete(id);
    ok ? p.resolve(result) : p.reject(new Error(error));
  };
  w.onerror = (e) => {
    const err = new Error(e.message || 'Python worker failed to start');
    pending.forEach((p) => p.reject(err));
    pending.clear();
    kill();
  };
  worker = w;
  ready = call({ type: 'init', indexURL }).then(() => undefined);
  ready.catch(() => kill());
}

function kill() {
  worker?.terminate();
  worker = null;
  ready = null;
}

function call(msg: Record<string, unknown>, onStatus?: (s: string) => void): Promise<any> {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onStatus });
    worker!.postMessage({ id, ...msg });
  });
}

/** Start downloading Pyodide in the background. Safe to call repeatedly. */
export function warmUp(indexURL: string): Promise<void> {
  if (!worker) spawn(indexURL);
  return ready!;
}

export async function runPython(opts: {
  indexURL: string;
  code: string;
  tests: { name: string; code: string }[];
  packages?: string[];
  timeoutMs: number;
  onStatus?: (s: string) => void;
}): Promise<RunResult> {
  opts.onStatus?.('Loading Python (first run downloads ~10 MB)…');
  await warmUp(opts.indexURL);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failTimeout: (e: Error) => void = () => {};
  const timeout = new Promise<never>((_, reject) => (failTimeout = reject));
  // The clock only starts once packages are loaded and user code is running,
  // so slow package downloads don't count against the time limit.
  const onStatus = (s: string) => {
    opts.onStatus?.(s);
    if (s.startsWith('Running') && !timer) {
      timer = setTimeout(() => {
        kill();
        pending.clear();
        failTimeout(new Error(`Timed out after ${opts.timeoutMs / 1000}s — is there an infinite loop? Python was restarted.`));
      }, opts.timeoutMs);
    }
  };
  try {
    return await Promise.race([
      call({ type: 'run', code: opts.code, tests: opts.tests, packages: opts.packages ?? [], harness }, onStatus),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}
