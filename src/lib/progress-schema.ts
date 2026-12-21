// Versioned, validated shape of a learner's progress on one Primer site.
// Shared by localStorage, JSON export/import and the GitHub gist backend.
import { z } from 'zod';

export const PROGRESS_VERSION = 2;

const iso = z.string();
export const testRecord = z.object({
  best: z.number().min(0).max(100),
  last: z.number().min(0).max(100),
  attempts: z.number().int().min(0),
  at: iso,
  history: z.array(z.object({ at: iso, pct: z.number() })).default([]),
});

export const siteProgress = z.object({
  version: z.literal(PROGRESS_VERSION),
  /** origin + base path, e.g. "https://alice.github.io/primer/" */
  site: z.string(),
  updatedAt: iso,
  /** "lesson:<course>/<module>/<lesson>", "ex:<id>", "quiz:<id>", "test:<course>/<test>" -> first completion time */
  done: z.record(iso),
  tests: z.record(testRecord),
  /** local date "YYYY-MM-DD" -> number of things completed that day */
  activity: z.record(z.number().int().min(0)),
  /** quiz id -> answered correctly on the first attempt */
  quizFirstTry: z.record(z.boolean()),
  prefs: z.object({ theme: z.string().optional(), mode: z.string().optional(), updatedAt: iso.optional() }).default({}),
});
export type SiteProgress = z.infer<typeof siteProgress>;
export type TestRecord = z.infer<typeof testRecord>;

/** The gist file holds every Primer site the learner uses. */
export const gistFile = z.object({
  version: z.literal(1),
  sites: z.record(z.unknown()),
});
export type GistFile = { version: 1; sites: Record<string, SiteProgress> };

export function emptyProgress(site: string): SiteProgress {
  return { version: PROGRESS_VERSION, site, updatedAt: new Date(0).toISOString(), done: {}, tests: {}, activity: {}, quizFirstTry: {}, prefs: {} };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Parse anything that might be progress (current version, the old v1
 * localStorage shape, or a damaged file) without throwing. Unknown keys and
 * ids for content that no longer exists are kept or ignored, never fatal.
 */
export function parseProgress(raw: unknown, site: string): SiteProgress {
  const ok = siteProgress.safeParse(raw);
  if (ok.success) return ok.data;
  const out = emptyProgress(site);
  if (!isObj(raw)) return out;
  if (isObj(raw.done)) for (const [k, v] of Object.entries(raw.done)) if (typeof v === 'string') out.done[k] = v;
  if (isObj(raw.tests)) {
    for (const [k, v] of Object.entries(raw.tests)) {
      const t = testRecord.safeParse({ history: [], ...(isObj(v) ? v : {}) });
      if (t.success) out.tests[k] = t.data;
    }
  }
  if (isObj(raw.activity)) for (const [k, v] of Object.entries(raw.activity)) if (typeof v === 'number' && v >= 0) out.activity[k] = Math.floor(v);
  if (Array.isArray(raw.days)) for (const d of raw.days) if (typeof d === 'string') out.activity[d] = Math.max(out.activity[d] ?? 0, 1); // v1
  if (isObj(raw.quizFirstTry)) for (const [k, v] of Object.entries(raw.quizFirstTry)) if (typeof v === 'boolean') out.quizFirstTry[k] = v;
  if (isObj(raw.prefs)) {
    const p = raw.prefs;
    out.prefs = { theme: typeof p.theme === 'string' ? p.theme : undefined, mode: typeof p.mode === 'string' ? p.mode : undefined, updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : undefined };
  }
  if (typeof raw.updatedAt === 'string') out.updatedAt = raw.updatedAt;
  return out;
}

export function parseGistFile(raw: unknown): GistFile {
  const ok = gistFile.safeParse(raw);
  if (!ok.success) return { version: 1, sites: {} };
  const sites: Record<string, SiteProgress> = {};
  for (const [k, v] of Object.entries(ok.data.sites)) sites[k] = parseProgress(v, k);
  return { version: 1, sites };
}
