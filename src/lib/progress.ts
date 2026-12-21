// Progress API used by components. Backed by progress-store.ts (localStorage +
// optional remote sync). Keys used in `done`:
//   lesson:<course>/<module>/<lesson>   lesson marked complete
//   quiz:<quiz-id>                      quiz answered correctly
//   ex:<exercise-id>                    all exercise tests passed
//   test:<course>/<test>                mock test passed (score >= pass mark)
import { get, update, replace, PROGRESS_EVENT } from './progress-store';
import { emptyProgress, type SiteProgress, type TestRecord } from './progress-schema';
import { streaks, dayKey } from './stats';

export { PROGRESS_EVENT };
export type { TestRecord };
export type Progress = SiteProgress;

export const load = (): SiteProgress => get();

function touch(p: SiteProgress) {
  const d = dayKey(new Date());
  p.activity[d] = (p.activity[d] ?? 0) + 1;
}

export function isDone(key: string): boolean {
  return Boolean(get().done[key]);
}

export function markDone(key: string) {
  if (get().done[key]) return;
  update((p) => {
    p.done[key] = new Date().toISOString();
    touch(p);
  });
}

export function unmark(key: string) {
  update((p) => { delete p.done[key]; });
}

/** Record whether a quiz was answered correctly on the first attempt (once). */
export function recordQuizFirstTry(id: string, correct: boolean) {
  if (id in get().quizFirstTry) return;
  update((p) => { p.quizFirstTry[id] = correct; });
}

export function recordTest(id: string, percent: number, passed: boolean) {
  update((p) => {
    const prev = p.tests[id];
    const at = new Date().toISOString();
    p.tests[id] = {
      best: Math.max(prev?.best ?? 0, percent),
      last: percent,
      attempts: (prev?.attempts ?? 0) + 1,
      at,
      history: [...(prev?.history ?? []), { at, pct: percent }].slice(-50),
    };
    if (passed && !p.done[`test:${id}`]) p.done[`test:${id}`] = at;
    touch(p);
  });
}

export function streak(p = get()): number {
  return streaks(p.activity).current;
}

export function resetAll() {
  replace(emptyProgress(get().site));
}

/** Per-item local storage for things like saved exercise code (never synced). */
export const kv = {
  get(key: string): string | null {
    try { return localStorage.getItem(`primer:${key}`); } catch { return null; }
  },
  set(key: string, value: string) {
    try { localStorage.setItem(`primer:${key}`, value); } catch { /* ignore */ }
  },
  remove(key: string) {
    try { localStorage.removeItem(`primer:${key}`); } catch { /* ignore */ }
  },
};
