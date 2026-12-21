// Progress storage interface. localStorage is the synchronous source of truth
// in the page; optional remote backends (e.g. a GitHub gist, see
// sync-github.ts) plug in with registerBackend() and are merged in/out.
import { emptyProgress, parseProgress, type SiteProgress } from './progress-schema';
import { mergeProgress, sameProgress } from './progress-merge';

const KEY = 'primer:progress:v2';
const LEGACY_KEY = 'primer:progress:v1';
export const PROGRESS_EVENT = 'primer:progress';

export const siteKey = () => {
  try { return location.origin + import.meta.env.BASE_URL; } catch { return 'unknown'; }
};

export interface ProgressBackend {
  /** Short label for status UI, e.g. "GitHub gist". */
  name: string;
  /** Called after local changes (debounced by the backend itself). */
  push(p: SiteProgress): void;
  /** Fetch remote progress; the store merges it into local. */
  pull(): Promise<SiteProgress | null>;
}

let cache: SiteProgress | null = null;
const listeners = new Set<(p: SiteProgress) => void>();
const backends = new Set<ProgressBackend>();

function readLocal(): SiteProgress {
  const site = siteKey();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return parseProgress(JSON.parse(raw), site);
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) return parseProgress(JSON.parse(legacy), site);
  } catch { /* unavailable or corrupt: start empty */ }
  return emptyProgress(site);
}

function writeLocal(p: SiteProgress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full or disabled */ }
}

function emit(p: SiteProgress) {
  listeners.forEach((f) => f(p));
  try { window.dispatchEvent(new CustomEvent(PROGRESS_EVENT)); } catch { /* non-browser */ }
}

export function get(): SiteProgress {
  if (!cache) cache = readLocal();
  return cache;
}

/** Apply a change, persist locally, notify listeners and push to backends. */
export function update(fn: (p: SiteProgress) => void) {
  const p = structuredClone(get());
  fn(p);
  p.updatedAt = new Date().toISOString();
  cache = p;
  writeLocal(p);
  emit(p);
  backends.forEach((b) => b.push(p));
}

/** Merge progress from elsewhere (import, remote) into local. */
export function mergeIn(other: SiteProgress, opts: { push?: boolean } = {}) {
  const merged = mergeProgress(get(), { ...other, site: get().site });
  if (sameProgress(merged, get())) return false;
  cache = merged;
  writeLocal(merged);
  emit(merged);
  if (opts.push !== false) backends.forEach((b) => b.push(merged));
  return true;
}

export function replace(p: SiteProgress) {
  cache = p;
  writeLocal(p);
  emit(p);
  backends.forEach((b) => b.push(p));
}

export function subscribe(fn: (p: SiteProgress) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function registerBackend(b: ProgressBackend) {
  backends.add(b);
  const remote = await b.pull();
  if (remote) mergeIn(remote, { push: false });
  b.push(get());
}

export function unregisterBackend(b: ProgressBackend) {
  backends.delete(b);
}

// Other tabs: pick up their writes.
try {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { cache = null; emit(get()); }
  });
} catch { /* non-browser */ }
