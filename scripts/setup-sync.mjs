#!/usr/bin/env node
// One-command setup for Primer's optional GitHub sign-in + gist sync.
//
//   npm run setup:sync                 set up (or repair) sign-in for this site
//   npm run setup:sync -- --teardown   delete the worker and print how to delete the GitHub App
//   npm run setup:sync -- --new-app    create a new GitHub App even if one is configured
//
// What it does (each step is skipped if already done):
//   1. Cloudflare: checks wrangler is logged in (opens `wrangler login` in your
//      browser if not), deploys sync-worker/ as primer-sync-<repo> on workers.dev.
//   2. GitHub: opens your browser on a page that submits a GitHub App *manifest*
//      (Gists: read & write only, no webhooks). You click "Create GitHub App";
//      GitHub redirects back to this script, which converts the code into the
//      app's client id + secret (POST /app-manifests/{code}/conversions).
//   3. Stores GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and SITE_ORIGIN as worker
//      secrets (never in the repo) and redeploys.
//   4. Writes the public worker URL, client id and app slug into site.config.mjs.
// Then commit and push.
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const WORKER_DIR = join(REPO, 'sync-worker');
const CONFIG = join(REPO, 'site.config.mjs');
const args = new Set(process.argv.slice(2));
const log = (...a) => console.log('›', ...a);
const die = (msg) => { console.error(`\n✗ ${msg}`); process.exit(1); };

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { cwd: opts.cwd ?? WORKER_DIR, encoding: 'utf8', input: opts.input, stdio: opts.inherit ? 'inherit' : ['pipe', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}
const wrangler = (argv, opts) => run('npx', ['--yes', 'wrangler@3', ...argv], opts);

function openBrowser(u) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const argv = process.platform === 'win32' ? ['/c', 'start', '', u] : [u];
  try { spawn(cmd, argv, { stdio: 'ignore', detached: true }).unref(); } catch { /* fall through */ }
  console.log(`\n  If your browser didn't open, visit:\n  ${u}\n`);
}

async function loadConfig() {
  const mod = await import(`${CONFIG}?t=${Date.now()}`);
  return mod.default;
}

function writeSyncConfig(values) {
  const src = readFileSync(CONFIG, 'utf8');
  const block = `    // setup:sync:begin\n    workerUrl: ${JSON.stringify(values.workerUrl)},\n    clientId: ${JSON.stringify(values.clientId)},\n    appSlug: ${JSON.stringify(values.appSlug)},\n    // setup:sync:end`;
  const next = src.replace(/ {4}\/\/ setup:sync:begin[\s\S]*?\/\/ setup:sync:end/, block);
  if (next === src && !src.includes('setup:sync:begin')) die('site.config.mjs has no "setup:sync" markers; restore them from the Primer repo.');
  writeFileSync(CONFIG, next);
}

function repoInfo() {
  const r = run('git', ['config', '--get', 'remote.origin.url'], { cwd: REPO });
  const m = r.out.trim().match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  return m ? { owner: m[1], repo: m[2] } : { owner: null, repo: REPO.split(/[\\/]/).filter(Boolean).pop() };
}

// ── teardown ────────────────────────────────────────────────────────────────
const cfg = await loadConfig();
const { owner, repo } = repoInfo();
const workerName = `primer-sync-${repo}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 54);

if (args.has('--teardown')) {
  log(`Deleting worker ${workerName}…`);
  const r = wrangler(['delete', '--name', workerName, '--force']);
  console.log(r.ok ? '  deleted' : `  (wrangler said: ${r.out.trim().split('\n').pop()})`);
  writeSyncConfig({ workerUrl: '', clientId: '', appSlug: '' });
  console.log(`\nNow delete the GitHub App (only you can):\n  https://github.com/settings/apps/${cfg.sync.appSlug || '<app-slug>'}/advanced  → "Delete GitHub App"\nThen commit site.config.mjs and push.`);
  process.exit(0);
}

// ── 1. Cloudflare ───────────────────────────────────────────────────────────
const siteUrl = new URL((cfg.siteUrl || (owner ? `https://${owner}.github.io` : 'https://example.github.io')).replace(/\/$/, '') + (cfg.basePath || '/').replace(/\/?$/, '/'));
const SITE_ORIGIN = siteUrl.origin;
console.log(`\nPrimer sync setup\n  site:   ${siteUrl.href}\n  origin: ${SITE_ORIGIN} (sign-in will only hand tokens to this origin)\n  worker: ${workerName}\n`);

log('Checking Cloudflare login (wrangler)…');
let who = wrangler(['whoami']);
if (!who.ok || /not authenticated|You are not logged in/i.test(who.out)) {
  log('Opening Cloudflare in your browser to authorise wrangler (click "Allow")…');
  if (!wrangler(['login'], { inherit: true }).ok) die('wrangler login failed.');
  who = wrangler(['whoami']);
}
console.log('  logged in');

function deploy() {
  const r = wrangler(['deploy', '--name', workerName]);
  const m = r.out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i);
  if (!r.ok || !m) {
    if (/workers\.dev subdomain|register a workers\.dev/i.test(r.out))
      die('Your Cloudflare account has no workers.dev subdomain yet. Open https://dash.cloudflare.com → Workers & Pages, pick a subdomain (free), then run this again.');
    die(`wrangler deploy failed:\n${r.out}`);
  }
  return m[0];
}
log('Deploying the sync worker…');
const workerUrl = deploy();
console.log(`  ${workerUrl}`);

// ── 2. GitHub App via manifest ──────────────────────────────────────────────
let clientId = cfg.sync.clientId;
let appSlug = cfg.sync.appSlug;
let clientSecret = null;
const haveSecrets = /GITHUB_CLIENT_SECRET/.test(wrangler(['secret', 'list', '--name', workerName]).out);

if (!clientId || !haveSecrets || args.has('--new-app')) {
  const state = randomBytes(16).toString('hex');
  const manifest = {
    name: `Primer sync – ${repo}`.slice(0, 34),
    url: siteUrl.href,
    description: `Lets learners save their progress on ${siteUrl.href} to a private gist on their own GitHub account.`,
    callback_urls: [`${workerUrl}/callback`],
    request_oauth_on_install: false,
    setup_on_update: false,
    public: true,
    default_permissions: { gists: 'write' },
    default_events: [],
    hook_attributes: { url: `${workerUrl}/`, active: false },
  };
  const result = await new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === '/') {
        const target = `https://github.com/settings/apps/new?state=${state}`;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><meta charset="utf-8"><title>Create Primer's GitHub App</title>
<body style="font:16px system-ui;max-width:40rem;margin:3rem auto;line-height:1.5">
<h1>Create the GitHub App</h1><p>Next, GitHub shows a pre-filled app with one permission: <b>Gists (read &amp; write)</b>. Check the name, then click <b>Create GitHub App</b>.</p>
<form method="post" action="${target}"><input type="hidden" name="manifest" value='${JSON.stringify({ ...manifest, redirect_url: `http://127.0.0.1:${server.address().port}/done` }).replace(/'/g, '&#39;')}'>
<button style="font:inherit;padding:.6rem 1rem">Continue to GitHub</button></form>
<script>document.forms[0].submit()</script>`);
        return;
      }
      if (u.pathname === '/done') {
        if (u.searchParams.get('state') !== state) { res.writeHead(400); res.end('State mismatch.'); return; }
        const code = u.searchParams.get('code');
        try {
          const r = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, { method: 'POST', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'primer-setup-sync' } });
          const j = await r.json();
          if (!r.ok) throw new Error(j.message ?? `GitHub ${r.status}`);
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<body style="font:16px system-ui;margin:3rem">GitHub App created. You can close this tab and return to the terminal.');
          server.close();
          resolve(j);
        } catch (e) {
          res.writeHead(500); res.end(String(e)); server.close(); reject(e);
        }
        return;
      }
      res.writeHead(404); res.end();
    });
    server.listen(0, '127.0.0.1', () => {
      log('Opening GitHub to create the app (one click: "Create GitHub App")…');
      openBrowser(`http://127.0.0.1:${server.address().port}/`);
    });
    setTimeout(() => { server.close(); reject(new Error('timed out after 15 minutes waiting for GitHub')); }, 15 * 60_000).unref();
  }).catch((e) => die(`GitHub App creation failed: ${e.message}`));
  clientId = result.client_id;
  clientSecret = result.client_secret;
  appSlug = result.slug;
  console.log(`  created app "${result.name}" (${result.html_url})`);
}

// ── 3. Secrets + redeploy ───────────────────────────────────────────────────
log('Storing worker secrets…');
const put = (k, v) => { const r = wrangler(['secret', 'put', k, '--name', workerName], { input: v }); if (!r.ok) die(`wrangler secret put ${k} failed:\n${r.out}`); };
put('GITHUB_CLIENT_ID', clientId);
if (clientSecret) put('GITHUB_CLIENT_SECRET', clientSecret);
put('SITE_ORIGIN', SITE_ORIGIN);
deploy();

// ── 4. Public config ────────────────────────────────────────────────────────
writeSyncConfig({ workerUrl, clientId, appSlug });
console.log(`
✓ Sign-in is ready.
  worker:     ${workerUrl}
  GitHub App: https://github.com/settings/apps/${appSlug}
  Wrote workerUrl, clientId and appSlug to site.config.mjs (public values; the secret stays in Cloudflare).

Next: commit site.config.mjs and push. After the Pages deploy, open the site → palette menu → "Sign in with GitHub".
In the app's settings, keep "Expire user authorization tokens" switched on (GitHub's default for new apps).`);
