// Wires the sign-in UI (header button, picker "Sync" section, footer status)
// and JSON export/import to the progress store and the GitHub sync backend.
import { get, mergeIn, siteKey } from './progress-store';
import { parseProgress, parseGistFile, siteProgress } from './progress-schema';
import { initSync, signIn, signOut, syncState, SYNC_EVENT, type SyncState } from './sync-github';

const worker = document.querySelector<HTMLElement>('[data-sync-config]')?.dataset.syncConfig ?? '';

function ago(t?: number) {
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  return s < 10 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

function render(s: SyncState) {
  const signedIn = Boolean(s.user) && s.status !== 'signed-out';
  document.querySelectorAll<HTMLElement>('[data-sync-when]').forEach((el) => (el.hidden = (el.dataset.syncWhen === 'signed-in') !== signedIn));
  document.querySelectorAll<HTMLElement>('[data-sync-user]').forEach((el) => (el.textContent = s.user ? `@${s.user}` : ''));
  const text = s.status === 'syncing' || s.status === 'connecting' ? 'Syncing…' : s.status === 'synced' ? `Synced ${ago(s.at)}.` : s.status === 'error' ? 'Sync paused.' : '';
  document.querySelectorAll<HTMLElement>('[data-sync-status]').forEach((el) => (el.textContent = text));
  document.querySelectorAll<HTMLAnchorElement>('[data-sync-gist]').forEach((a) => { if (s.gistUrl) a.href = s.gistUrl; });
  document.querySelectorAll<HTMLElement>('[data-sync-message]').forEach((el) => { el.hidden = !s.message; el.textContent = s.message ?? ''; });
  document.querySelectorAll<HTMLElement>('[data-sync-head]').forEach((b) => {
    b.textContent = signedIn ? `@${s.user}` : s.status === 'connecting' ? 'Signing in…' : 'Sign in';
    b.title = signedIn ? `Progress syncs to your GitHub gist. ${text}` : 'Sign in with GitHub to sync progress across devices';
    b.classList.toggle('is-signed-in', signedIn);
  });
  document.querySelectorAll<HTMLElement>('[data-sync-footer]').forEach((el) => {
    el.textContent = signedIn ? `Progress synced to GitHub as @${s.user} · ${text || 'connected'}` : s.status === 'off' ? 'Progress is saved in this browser' : 'Progress is saved in this browser · sign in to sync';
  });
}

window.addEventListener(SYNC_EVENT, (e) => render((e as CustomEvent<SyncState>).detail));
document.addEventListener('click', (e) => {
  const t = e.target as Element;
  if (t.closest('[data-sync-signin]')) signIn();
  if (t.closest('[data-sync-signout]')) signOut();
  const head = t.closest('[data-sync-head]');
  if (head) {
    if (head.classList.contains('is-signed-in')) document.getElementById('picker-btn')?.click();
    else signIn();
  }
});
setInterval(() => render(syncState()), 30_000);
initSync(worker);
render(syncState());

// ── Export / import (works with or without sign-in) ──
document.querySelectorAll('[data-export-progress]').forEach((b) =>
  b.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(get(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `primer-progress-${location.hostname}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }),
);
const file = document.querySelector<HTMLInputElement>('[data-import-file]');
document.querySelectorAll('[data-import-progress]').forEach((b) => b.addEventListener('click', () => file?.click()));
file?.addEventListener('change', async () => {
  const f = file.files?.[0];
  file.value = '';
  if (!f) return;
  try {
    const raw = JSON.parse(await f.text());
    // Accept a single-site export or the multi-site gist file.
    let incoming;
    if (raw?.sites) {
      const g = parseGistFile(raw);
      incoming = g.sites[siteKey()] ?? Object.values(g.sites)[0];
    } else incoming = siteProgress.safeParse(raw).success ? raw : parseProgress(raw, siteKey());
    if (!incoming) throw new Error('no progress found in file');
    const before = Object.keys(get().done).length;
    mergeIn(parseProgress(incoming, siteKey()));
    const added = Object.keys(get().done).length - before;
    alert(`Imported. ${added} new completion${added === 1 ? '' : 's'} merged into this browser's progress.`);
  } catch (e) {
    alert(`Couldn't import that file: ${e instanceof Error ? e.message : e}`);
  }
});
