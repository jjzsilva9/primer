// GitHub sign-in + gist sync backend. The site owner deploys a tiny
// Cloudflare Worker (sync-worker/) that holds the GitHub App's client secret
// and swaps the OAuth code / refresh token for user tokens. Everything else
// happens here, in the learner's browser, against api.github.com.
//
// Stored in this browser only: the user token (localStorage "primer:auth"),
// the gist id and the GitHub login. Sign out removes them.
import { get, mergeIn, registerBackend, unregisterBackend, siteKey, type ProgressBackend } from './progress-store';
import { parseGistFile, type GistFile } from './progress-schema';
import { mergeIntoGist } from './progress-merge';

const AUTH_KEY = 'primer:auth';
const GIST_KEY = 'primer:gist-id';
const USER_KEY = 'primer:gh-user';
export const GIST_FILE = 'primer-progress.json';
export const SYNC_EVENT = 'primer:sync';
const API = 'https://api.github.com';
const DEBOUNCE_MS = 5000;

interface Auth { access_token: string; refresh_token?: string; expires_at?: number; refresh_expires_at?: number }
export type SyncState = { status: 'off' | 'signed-out' | 'connecting' | 'syncing' | 'synced' | 'error'; user?: string; at?: number; message?: string; gistUrl?: string };

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

let worker = '';
let state: SyncState = { status: 'off' };
let backend: ProgressBackend | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending = false;
let flushing: Promise<void> | null = null;

function setState(s: Partial<SyncState>) {
  state = { ...state, ...s };
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: state }));
}
export const syncState = () => state;

function readAuth(): Auth | null {
  try { return JSON.parse(ls.get(AUTH_KEY) ?? 'null'); } catch { return null; }
}
function saveAuth(t: { access_token: string; refresh_token?: string; expires_in?: number; refresh_token_expires_in?: number }) {
  const now = Date.now();
  const a: Auth = {
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: t.expires_in ? now + t.expires_in * 1000 : undefined,
    refresh_expires_at: t.refresh_token_expires_in ? now + t.refresh_token_expires_in * 1000 : undefined,
  };
  ls.set(AUTH_KEY, JSON.stringify(a));
  return a;
}

async function token(): Promise<string> {
  let a = readAuth();
  if (!a) throw new Error('signed out');
  if (a.expires_at && a.expires_at - 60_000 < Date.now()) {
    if (!a.refresh_token) throw new Error('session expired');
    const r = await fetch(`${worker}/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: a.refresh_token }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('session expired');
    a = saveAuth(j);
  }
  return a.access_token;
}

async function gh(path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${await token()}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers ?? {}) },
  });
  if (res.status === 401) throw new Error('session expired');
  return res;
}

async function readGist(id: string): Promise<GistFile | null> {
  const r = await gh(`/gists/${id}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const g = await r.json();
  const f = g.files?.[GIST_FILE];
  if (!f) return null;
  setState({ gistUrl: g.html_url });
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  try { return parseGistFile(JSON.parse(text)); } catch { return { version: 1, sites: {} }; }
}

async function findGist(): Promise<string | null> {
  const cached = ls.get(GIST_KEY);
  if (cached) {
    const r = await gh(`/gists/${cached}`);
    if (r.ok && (await r.json()).files?.[GIST_FILE]) return cached;
    ls.del(GIST_KEY);
  }
  for (let page = 1; page <= 10; page++) {
    const r = await gh(`/gists?per_page=100&page=${page}`);
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const list = await r.json();
    const hit = list.find((g: { files: Record<string, unknown> }) => g.files && GIST_FILE in g.files);
    if (hit) { ls.set(GIST_KEY, hit.id); return hit.id; }
    if (list.length < 100) break;
  }
  return null;
}

async function flush() {
  if (flushing) { pending = true; return flushing; }
  pending = false;
  flushing = (async () => {
    try {
      setState({ status: 'syncing' });
      const site = siteKey();
      const id = await findGist();
      const remote = id ? await readGist(id) : null;
      const { file, merged } = mergeIntoGist(remote ?? { version: 1, sites: {} }, site, get());
      const body = JSON.stringify({ description: 'Primer learning progress (managed by Primer sites; safe to keep secret)', files: { [GIST_FILE]: { content: JSON.stringify(file, null, 2) } } });
      if (id) {
        const r = await gh(`/gists/${id}`, { method: 'PATCH', body, keepalive: document.visibilityState === 'hidden' });
        if (!r.ok) throw new Error(`GitHub ${r.status}`);
      } else {
        const r = await gh('/gists', { method: 'POST', body: JSON.stringify({ ...JSON.parse(body), public: false }) });
        if (!r.ok) throw new Error(`GitHub ${r.status}`);
        const g = await r.json();
        ls.set(GIST_KEY, g.id);
        setState({ gistUrl: g.html_url });
      }
      mergeIn(merged, { push: false });
      setState({ status: 'synced', at: Date.now(), message: undefined });
    } catch (e) {
      handleError(e);
    } finally {
      flushing = null;
      if (pending) schedule(500);
    }
  })();
  return flushing;
}

function handleError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/session expired|signed out/.test(msg)) {
    signOut();
    setState({ status: 'signed-out', message: 'Your GitHub session expired. Sign in again to keep syncing.' });
  } else {
    setState({ status: 'error', message: `Couldn't sync (${msg}). Progress is still saved in this browser.` });
  }
}

function schedule(ms = DEBOUNCE_MS) {
  pending = true;
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
}

async function start() {
  setState({ status: 'connecting', user: ls.get(USER_KEY) ?? undefined });
  try {
    const r = await gh('/user');
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const u = await r.json();
    ls.set(USER_KEY, u.login);
    setState({ user: u.login });
    backend = {
      name: 'GitHub gist',
      push: () => schedule(),
      pull: async () => {
        const id = await findGist();
        if (!id) return null;
        const f = await readGist(id);
        return f?.sites[siteKey()] ?? null;
      },
    };
    await registerBackend(backend);
    await flush();
  } catch (e) {
    handleError(e);
  }
}

export function signIn() {
  if (!worker) return;
  const popup = window.open(`${worker}/login`, 'primer-sync', 'width=620,height=760');
  if (!popup) { location.href = `${worker}/login?mode=redirect&return=${encodeURIComponent(location.href)}`; return; }
  setState({ status: 'connecting', message: undefined });
  const workerOrigin = new URL(worker).origin;
  const onMsg = (e: MessageEvent) => {
    if (e.origin !== workerOrigin || e.data?.type !== 'primer-auth') return;
    window.removeEventListener('message', onMsg);
    if (e.data.error || !e.data.access_token) { setState({ status: 'signed-out', message: `Sign-in failed: ${e.data.error ?? 'no token'}` }); return; }
    saveAuth(e.data);
    void start();
  };
  window.addEventListener('message', onMsg);
}

export function signOut() {
  clearTimeout(timer);
  if (backend) unregisterBackend(backend);
  backend = null;
  [AUTH_KEY, GIST_KEY, USER_KEY].forEach(ls.del);
  setState({ status: 'signed-out', user: undefined, at: undefined, gistUrl: undefined, message: undefined });
}

export function initSync(workerUrl: string) {
  worker = workerUrl.replace(/\/$/, '');
  if (!worker) { setState({ status: 'off' }); return; }
  // Redirect-mode sign-in (popup blocked): token arrives in the URL fragment.
  const m = location.hash.match(/primer-auth=([^&]+)/);
  if (m) {
    try { saveAuth(JSON.parse(decodeURIComponent(m[1]))); } catch { /* ignore */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (readAuth()) void start();
  else setState({ status: 'signed-out' });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending) void flush(); });
}
