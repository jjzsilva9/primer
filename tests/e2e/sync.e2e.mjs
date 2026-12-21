#!/usr/bin/env node
// End-to-end test of GitHub sign-in + gist sync against a mocked worker and a
// mocked GitHub API (no network needed). Builds the site with sync enabled,
// serves it, and drives two "devices" (browser contexts).
//
//   npm run test:e2e          (set CHROME_PATH to use an installed Chrome)
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const PORT = 4329;
const ORIGIN = `http://localhost:${PORT}`;
const SITE = `${ORIGIN}/primer/`;
const WORKER = 'https://sync.primer.test';
const env = { ...process.env, PRIMER_SYNC_URL: WORKER };

console.log('building with sync enabled…');
const b = spawnSync('npx', ['astro', 'build'], { env, stdio: 'inherit' });
assert.equal(b.status, 0, 'build failed');
const server = spawn('npx', ['astro', 'preview', '--port', String(PORT)], { env, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));

// ── mocked GitHub ──
const gists = new Map();
const calls = [];
let nextId = 1;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-github-api-version, accept', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS' };
async function github(route) {
  const req = route.request();
  const u = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  assert.equal(req.headers()['authorization'], 'Bearer ghu_test', 'token sent as Bearer');
  calls.push(`${req.method()} ${u.pathname}`);
  const json = (body, status = 200) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const view = (id) => ({ id, html_url: `https://gist.github.com/${id}`, files: Object.fromEntries(Object.entries(gists.get(id).files).map(([k, v]) => [k, { filename: k, content: v.content, truncated: false }])) });
  if (u.pathname === '/user') return json({ login: 'octo' });
  if (u.pathname === '/gists' && req.method() === 'GET') return json([...gists.keys()].map(view));
  if (u.pathname === '/gists' && req.method() === 'POST') {
    const body = JSON.parse(req.postData());
    assert.equal(body.public, false, 'gist must be secret');
    const id = `g${nextId++}`;
    gists.set(id, { files: body.files });
    return json(view(id), 201);
  }
  const m = u.pathname.match(/^\/gists\/(\w+)$/);
  if (m && gists.has(m[1])) {
    if (req.method() === 'PATCH') gists.get(m[1]).files = { ...gists.get(m[1]).files, ...JSON.parse(req.postData()).files };
    return json(view(m[1]));
  }
  return json({ message: 'Not Found' }, 404);
}
// ── mocked worker: the popup immediately hands tokens to the opener, like /callback ──
async function workerRoute(route) {
  const u = new URL(route.request().url());
  if (u.pathname === '/login') {
    return route.fulfill({ status: 200, contentType: 'text/html', body: `<script>window.opener.postMessage({type:'primer-auth',access_token:'ghu_test',refresh_token:'ghr_test',expires_in:28800}, ${JSON.stringify(ORIGIN)}); window.close();</script>` });
  }
  return route.fulfill({ status: 404, body: '' });
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const gistContent = () => JSON.parse([...gists.values()][0].files['primer-progress.json'].content);
let failed = false;
try {
  // Device 1: has local progress, signs in → gist created with it.
  const d1 = await browser.newContext();
  await d1.route('https://api.github.com/**', github);
  await d1.route(`${WORKER}/**`, workerRoute);
  await d1.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('primer:progress:v1', JSON.stringify({ done: { 'lesson:example-probability/foundations/events-and-probability': '2026-12-20T10:00:00Z' }, tests: {}, days: ['2026-12-20'] }));
      sessionStorage.setItem('seeded', '1');
    }
  });
  const p1 = await d1.newPage();
  await p1.goto(SITE, { waitUntil: 'networkidle' });
  assert.equal((await p1.textContent('[data-sync-head]')).trim(), 'Sign in');
  await p1.click('[data-sync-head]');
  await p1.waitForFunction(() => document.querySelector('[data-sync-head]')?.textContent === '@octo', null, { timeout: 10000 });
  await p1.waitForFunction(() => /Synced/.test(document.querySelector('[data-sync-footer]')?.textContent ?? ''), null, { timeout: 15000 });
  assert.equal(gists.size, 1, 'one gist created');
  let g = gistContent();
  assert.equal(g.version, 1);
  assert.ok(g.sites[SITE], `gist keyed by site ${SITE}`);
  assert.ok(g.sites[SITE].done['lesson:example-probability/foundations/events-and-probability'], 'local progress uploaded');
  console.log('✓ device 1 signed in and created the gist:', calls.join(', '));

  // Device 2: fresh browser, already signed in → pulls progress from the gist.
  const d2 = await browser.newContext();
  await d2.route('https://api.github.com/**', github);
  await d2.route(`${WORKER}/**`, workerRoute);
  await d2.addInitScript(() => localStorage.setItem('primer:auth', JSON.stringify({ access_token: 'ghu_test', refresh_token: 'ghr_test', expires_at: Date.now() + 3600_000 })));
  const p2 = await d2.newPage();
  await p2.goto(`${SITE}courses/example-probability/`, { waitUntil: 'networkidle' });
  await p2.waitForFunction(() => document.querySelector('[data-done-key="lesson:example-probability/foundations/events-and-probability"]')?.classList.contains('is-done'), null, { timeout: 10000 });
  console.log('✓ device 2 restored progress from the gist');

  // Device 2 completes another lesson → merged back into the gist (debounced).
  await p2.goto(`${SITE}courses/example-probability/foundations/expectation-and-variance/`, { waitUntil: 'networkidle' });
  await p2.click('#complete-btn');
  await p2.waitForTimeout(7000);
  g = gistContent();
  const done = Object.keys(g.sites[SITE].done);
  assert.ok(done.includes('lesson:example-probability/foundations/expectation-and-variance'), 'new completion synced');
  assert.ok(done.includes('lesson:example-probability/foundations/events-and-probability'), 'old completion kept');
  console.log('✓ device 2 change merged into the gist');

  // Sign out removes the token from the browser.
  await p2.click('#picker-btn');
  await p2.click('[data-sync-signout]');
  assert.equal(await p2.evaluate(() => localStorage.getItem('primer:auth')), null);
  console.log('✓ sign out removed the token');
} catch (e) {
  failed = true;
  console.error('✗', e);
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
