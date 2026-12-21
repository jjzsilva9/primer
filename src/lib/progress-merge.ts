// Pure merge rules, used when combining localStorage with an imported file or
// the learner's gist (two devices may have progressed independently).
//   done:         union; keep the earliest completion time
//   tests:        best = max, attempts = max, last = from the latest attempt, history = union
//   activity:     per day, the larger count
//   quizFirstTry: the earliest record wins (a first try can't be retaken); a wins ties
//   prefs:        the most recently updated wins
import type { SiteProgress, TestRecord, GistFile } from './progress-schema';

const minIso = (a?: string, b?: string) => (!a ? b! : !b ? a : a < b ? a : b);
const maxIso = (a?: string, b?: string) => (!a ? b! : !b ? a : a > b ? a : b);

function mergeTest(a?: TestRecord, b?: TestRecord): TestRecord {
  if (!a) return b!;
  if (!b) return a;
  const seen = new Set<string>();
  const history = [...a.history, ...b.history]
    .filter((h) => (seen.has(h.at + h.pct) ? false : (seen.add(h.at + h.pct), true)))
    .sort((x, y) => (x.at < y.at ? -1 : 1));
  const latest = a.at >= b.at ? a : b;
  return { best: Math.max(a.best, b.best), attempts: Math.max(a.attempts, b.attempts, history.length), last: latest.last, at: latest.at, history };
}

export function mergeProgress(a: SiteProgress, b: SiteProgress): SiteProgress {
  const done: Record<string, string> = { ...b.done };
  for (const [k, v] of Object.entries(a.done)) done[k] = minIso(v, done[k]);
  const tests: Record<string, TestRecord> = {};
  for (const k of new Set([...Object.keys(a.tests), ...Object.keys(b.tests)])) tests[k] = mergeTest(a.tests[k], b.tests[k]);
  const activity: Record<string, number> = { ...b.activity };
  for (const [d, n] of Object.entries(a.activity)) activity[d] = Math.max(n, activity[d] ?? 0);
  const quizFirstTry = { ...b.quizFirstTry, ...a.quizFirstTry };
  const prefs = (a.prefs.updatedAt ?? '') >= (b.prefs.updatedAt ?? '') ? a.prefs : b.prefs;
  return { version: a.version, site: a.site, updatedAt: maxIso(a.updatedAt, b.updatedAt), done, tests, activity, quizFirstTry, prefs };
}

/** Put one site's progress into the multi-site gist file, merging with what's there. */
export function mergeIntoGist(file: GistFile, site: string, local: SiteProgress): { file: GistFile; merged: SiteProgress } {
  const remote = file.sites[site];
  const merged = remote ? mergeProgress(local, remote) : local;
  return { file: { version: 1, sites: { ...file.sites, [site]: merged } }, merged };
}

/** True if b adds nothing to a (used to skip needless writes). */
export function sameProgress(a: SiteProgress, b: SiteProgress): boolean {
  const strip = (p: SiteProgress) => JSON.stringify({ ...p, updatedAt: '' });
  return strip(a) === strip(b);
}
