// Learner progress, stored only in this browser's localStorage. No accounts,
// no backend. Every access is wrapped in try/catch so private browsing modes
// or disabled storage degrade gracefully to "no progress saved".
//
// Keys used in `done`:
//   lesson:<course>/<module>/<lesson>   lesson marked complete
//   quiz:<quiz-id>                      quiz answered correctly
//   ex:<exercise-id>                    all exercise tests passed
//   test:<course>/<test>                mock test passed (score >= pass mark)

const STORAGE_KEY = 'primer:progress:v1';
export const PROGRESS_EVENT = 'primer:progress';

export interface TestRecord { best: number; last: number; attempts: number; at: string }
export interface Progress {
  done: Record<string, string>;
  tests: Record<string, TestRecord>;
  days: string[];
}

const empty = (): Progress => ({ done: {}, tests: {}, days: [] });

export function load(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw);
    return { done: p.done ?? {}, tests: p.tests ?? {}, days: Array.isArray(p.days) ? p.days : [] };
  } catch {
    return empty();
  }
}

function save(p: Progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable or full: progress just isn't persisted */
  }
  try {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
  } catch {
    /* non-browser */
  }
}

function today(d = new Date()) {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

function touch(p: Progress) {
  const t = today();
  if (!p.days.includes(t)) p.days = [...p.days, t].slice(-400);
}

export function isDone(key: string): boolean {
  return Boolean(load().done[key]);
}

export function markDone(key: string) {
  const p = load();
  if (!p.done[key]) p.done[key] = new Date().toISOString();
  touch(p);
  save(p);
}

export function unmark(key: string) {
  const p = load();
  delete p.done[key];
  save(p);
}

export function recordTest(id: string, percent: number, passed: boolean) {
  const p = load();
  const prev = p.tests[id];
  p.tests[id] = {
    best: Math.max(prev?.best ?? 0, percent),
    last: percent,
    attempts: (prev?.attempts ?? 0) + 1,
    at: new Date().toISOString(),
  };
  if (passed) p.done[`test:${id}`] = p.done[`test:${id}`] ?? new Date().toISOString();
  touch(p);
  save(p);
}

/** Consecutive days with activity, ending today (or yesterday, so a streak
 *  isn't shown as broken before you've studied today). */
export function streak(p = load()): number {
  const set = new Set(p.days);
  const d = new Date();
  if (!set.has(today(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(today(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function resetAll() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  save(empty());
}

/** Per-item local storage for things like saved exercise code. */
export const kv = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`primer:${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`primer:${key}`, value);
    } catch {
      /* ignore */
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(`primer:${key}`);
    } catch {
      /* ignore */
    }
  },
};
