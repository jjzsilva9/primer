import { describe, it, expect } from 'vitest';
import { mergeProgress, mergeIntoGist, sameProgress } from '../src/lib/progress-merge';
import { emptyProgress, parseProgress, parseGistFile, type SiteProgress } from '../src/lib/progress-schema';

const SITE = 'https://alice.github.io/primer/';
const mk = (over: Partial<SiteProgress>): SiteProgress => ({ ...emptyProgress(SITE), ...over });

describe('mergeProgress', () => {
  it('unions completions and keeps the earliest time', () => {
    const a = mk({ done: { 'lesson:c/m/a': '2026-01-02T00:00:00Z', 'ex:x': '2026-01-05T00:00:00Z' } });
    const b = mk({ done: { 'lesson:c/m/a': '2026-01-01T00:00:00Z', 'quiz:q': '2026-01-03T00:00:00Z' } });
    const m = mergeProgress(a, b);
    expect(m.done).toEqual({ 'lesson:c/m/a': '2026-01-01T00:00:00Z', 'ex:x': '2026-01-05T00:00:00Z', 'quiz:q': '2026-01-03T00:00:00Z' });
  });

  it('takes the max best score, latest last score and unions history', () => {
    const a = mk({ tests: { t: { best: 80, last: 60, attempts: 2, at: '2026-01-02T00:00:00Z', history: [{ at: '2026-01-01T00:00:00Z', pct: 80 }, { at: '2026-01-02T00:00:00Z', pct: 60 }] } } });
    const b = mk({ tests: { t: { best: 90, last: 90, attempts: 1, at: '2026-01-03T00:00:00Z', history: [{ at: '2026-01-03T00:00:00Z', pct: 90 }] } } });
    const t = mergeProgress(a, b).tests.t;
    expect(t.best).toBe(90);
    expect(t.last).toBe(90);
    expect(t.attempts).toBe(3);
    expect(t.history.map((h) => h.pct)).toEqual([80, 60, 90]);
  });

  it('keeps the larger daily activity count and the newer prefs', () => {
    const a = mk({ activity: { '2026-01-01': 2, '2026-01-02': 1 }, prefs: { theme: 'metro', updatedAt: '2026-01-05T00:00:00Z' } });
    const b = mk({ activity: { '2026-01-01': 5 }, prefs: { theme: 'trail', updatedAt: '2026-01-04T00:00:00Z' } });
    const m = mergeProgress(a, b);
    expect(m.activity).toEqual({ '2026-01-01': 5, '2026-01-02': 1 });
    expect(m.prefs.theme).toBe('metro');
  });

  it('is commutative for completions and idempotent', () => {
    const a = mk({ done: { x: '2026-01-01T00:00:00Z' }, activity: { d: 1 } });
    const b = mk({ done: { y: '2026-01-02T00:00:00Z' }, activity: { d: 3 } });
    expect(mergeProgress(a, b).done).toEqual(mergeProgress(b, a).done);
    const m = mergeProgress(a, b);
    expect(sameProgress(mergeProgress(m, m), m)).toBe(true);
  });

  it('keeps the first quiz first-try record from the left side', () => {
    const m = mergeProgress(mk({ quizFirstTry: { q: false } }), mk({ quizFirstTry: { q: true, r: true } }));
    expect(m.quizFirstTry).toEqual({ q: false, r: true });
  });
});

describe('gist file', () => {
  it('merges one site without touching other sites', () => {
    const other = mk({ site: 'https://bob.github.io/maths/', done: { z: '2026-01-01T00:00:00Z' } });
    const file = { version: 1 as const, sites: { [other.site]: other, [SITE]: mk({ done: { a: '2026-01-01T00:00:00Z' } }) } };
    const { file: out, merged } = mergeIntoGist(file, SITE, mk({ done: { b: '2026-01-02T00:00:00Z' } }));
    expect(Object.keys(out.sites).sort()).toEqual([other.site, SITE].sort());
    expect(out.sites[other.site]).toEqual(other);
    expect(Object.keys(merged.done).sort()).toEqual(['a', 'b']);
  });

  it('tolerates junk and old formats', () => {
    expect(parseGistFile({ nope: true })).toEqual({ version: 1, sites: {} });
    const v1 = parseProgress({ done: { 'lesson:old/x/y': '2025-01-01T00:00:00Z', bad: 3 }, tests: { t: { best: 50, last: 50, attempts: 1, at: 'x' } }, days: ['2025-01-01'] }, SITE);
    expect(v1.done).toEqual({ 'lesson:old/x/y': '2025-01-01T00:00:00Z' });
    expect(v1.tests.t.history).toEqual([]);
    expect(v1.activity).toEqual({ '2025-01-01': 1 });
    expect(parseProgress('garbage', SITE)).toEqual(emptyProgress(SITE));
  });
});
