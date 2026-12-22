#!/usr/bin/env node
// Runs every exercise through local python3 with the same harness the browser
// uses (src/lib/harness.py) and asserts that:
//   1. the reference `solution` passes every test, and
//   2. the `starter` code does NOT pass every test (otherwise the exercise is trivial).
//
// Usage: npm run check:exercises [-- <exercise-id> ...]
// Env:   PYTHON=python3.12 to choose an interpreter.
// Needs: numpy, pandas, scipy for exercises that import them:
//        pip install numpy pandas scipy   (add --break-system-packages on some Linux distros)
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { parse as parseYaml } from 'yaml';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const ROOT = join(REPO, 'src/content/courses');
const PYTHON = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
const TIMEOUT_MS = 60_000;
const only = new Set(process.argv.slice(2));
const harness = readFileSync(join(REPO, 'src/lib/harness.py'), 'utf8');
const driver = `${harness}\nimport sys\nprint(__primer_run(sys.stdin.read()))\n`;

const files = [];
for (const course of existsSync(ROOT) ? readdirSync(ROOT) : []) {
  const dir = join(ROOT, course, 'exercises');
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort()) {
    const id = f.replace(/\.yaml$/, '');
    if (!only.size || only.has(id)) files.push({ id, file: join(dir, f) });
  }
}

function runPython(code, tests) {
  return new Promise((resolve) => {
    const p = spawn(PYTHON, ['-I', '-c', driver], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let errOut = '';
    const timer = setTimeout(() => {
      p.kill('SIGKILL');
      resolve({ crashed: `timed out after ${TIMEOUT_MS / 1000}s` });
    }, TIMEOUT_MS);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (errOut += d));
    p.on('error', (e) => {
      clearTimeout(timer);
      resolve({ crashed: `could not start ${PYTHON}: ${e.message}` });
    });
    p.on('close', (status) => {
      clearTimeout(timer);
      const last = out.trim().split('\n').pop() ?? '';
      try {
        resolve(JSON.parse(last));
      } catch {
        resolve({ crashed: `python exited with ${status}: ${errOut.trim() || out.trim()}` });
      }
    });
    p.stdin.end(JSON.stringify({ code, tests: tests.map(({ name, code }) => ({ name, code })) }));
  });
}

async function check({ id, file }) {
  const problems = [];
  let ex;
  try {
    ex = parseYaml(readFileSync(file, 'utf8'));
  } catch (e) {
    return { id, file, problems: [`invalid YAML: ${e.message}`] };
  }
  for (const k of ['starter', 'solution', 'tests']) if (!ex?.[k]) problems.push(`missing "${k}"`);
  if (problems.length) return { id, file, problems };

  const [sol, start] = await Promise.all([runPython(ex.solution, ex.tests), runPython(ex.starter, ex.tests)]);
  const missingModule = (r) => /ModuleNotFoundError|No module named/.test(JSON.stringify(r));

  if (sol.crashed) problems.push(`solution: ${sol.crashed}`);
  else if (!sol.ok) problems.push(`solution raised: ${sol.error}`);
  else if (sol.passed !== sol.total)
    sol.results.filter((r) => !r.passed).forEach((r) => problems.push(`solution fails test "${r.name}": ${r.message}`));

  if (start.crashed) problems.push(`starter: ${start.crashed}`);
  else if (start.ok && start.passed === start.total) problems.push('starter code already passes every test — the tests are too weak or the starter gives the answer away');

  const hint = problems.length && (missingModule(sol) || missingModule(start)) ? 'install the missing package locally, e.g. pip install numpy pandas scipy' : '';
  return { id, file, problems, hint, sol, start };
}

const results = [];
const queue = [...files];
const workers = Array.from({ length: Math.max(1, Math.min(cpus().length, 8)) }, async () => {
  while (queue.length) results.push(await check(queue.shift()));
});
await Promise.all(workers);
results.sort((a, b) => a.id.localeCompare(b.id));

let failed = 0;
for (const r of results) {
  if (r.problems.length) {
    failed++;
    console.error(`✗ ${r.id}  (${relative(REPO, r.file)})`);
    r.problems.forEach((p) => console.error(`    - ${p}`));
    if (r.hint) console.error(`    hint: ${r.hint}`);
  } else {
    console.log(`✓ ${r.id}  solution ${r.sol.passed}/${r.sol.total}, starter ${r.start.ok ? r.start.passed : 0}/${r.start.total}`);
  }
}
if (!files.length) console.warn(only.size ? `no exercises matched: ${[...only].join(', ')}` : 'no exercises found');
if (failed) {
  console.error(`\n✗ check:exercises: ${failed} of ${results.length} exercise(s) failed`);
  process.exit(1);
}
console.log(`\n✓ check:exercises: all ${results.length} exercise(s) OK (solutions pass, starters fail)`);
