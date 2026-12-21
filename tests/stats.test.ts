import { describe, it, expect } from 'vitest';
import { streaks, heatmap, summary } from '../src/lib/stats';
import { emptyProgress } from '../src/lib/progress-schema';

const days = (start: string, n: number, skip: number[] = []) => {
  const out: Record<string, number> = {};
  const d = new Date(start + 'T12:00:00');
  for (let i = 0; i < n; i++) {
    if (!skip.includes(i)) out[d.toISOString().slice(0, 10)] = 1;
    d.setDate(d.getDate() + 1);
  }
  return out;
};
const at = (s: string) => new Date(s + 'T15:00:00');

describe('streaks', () => {
  it('counts consecutive days and does not break on an unfinished today', () => {
    const a = days('2026-03-01', 5); // 1..5
    expect(streaks(a, at('2026-03-05')).current).toBe(5);
    expect(streaks(a, at('2026-03-06')).current).toBe(5);
    expect(streaks(a, at('2026-03-07')).current).toBe(0);
    expect(streaks(a, at('2026-03-07')).longest).toBe(5);
  });

  it('earns a freeze per 7 days and spends it on one missed day', () => {
    const a = days('2026-03-01', 10, [7]); // 7 days, miss day 8, then 2 more
    const s = streaks(a, at('2026-03-10'));
    expect(s.frozenDays).toEqual(['2026-03-08']);
    expect(s.current).toBe(9);
  });

  it('without a freeze a missed day resets', () => {
    const a = days('2026-03-01', 6, [3]);
    expect(streaks(a, at('2026-03-06')).current).toBe(2);
  });

  it('banks at most two freezes', () => {
    expect(streaks(days('2026-01-01', 40), at('2026-02-09')).freezes).toBe(2);
  });
});

describe('heatmap and summary', () => {
  it('builds 26 week columns of 7 days ending this week', () => {
    const cols = heatmap({ '2026-03-04': 2 }, 26, at('2026-03-04'));
    expect(cols).toHaveLength(26);
    expect(cols.every((c) => c.length === 7)).toBe(true);
    expect(cols.flat().find((d) => d.date === '2026-03-04')?.count).toBe(2);
  });

  it('unlocks badges only for real achievements', () => {
    const p = emptyProgress('s');
    const courses = [{ id: 'c', title: 'C', lessons: [{ key: 'lesson:c/m/a', minutes: 30 }, { key: 'lesson:c/m/b', minutes: 30 }] }];
    const pathways = [{ id: 'p', title: 'P', courses: ['c'] }];
    let s = summary(p, courses, pathways);
    expect(s.badges.filter((b) => b.unlocked)).toHaveLength(0);
    p.done['lesson:c/m/a'] = 'x';
    s = summary(p, courses, pathways);
    expect(s.badges.find((b) => b.id === 'first-lesson')?.unlocked).toBe(true);
    expect(s.badges.find((b) => b.id === 'course')?.unlocked).toBe(false);
    p.done['lesson:c/m/b'] = 'x';
    p.tests['c/t'] = { best: 100, last: 100, attempts: 1, at: 'x', history: [] };
    p.quizFirstTry = { a: true, b: false };
    s = summary(p, courses, pathways);
    expect(s.badges.filter((b) => b.unlocked).map((b) => b.id)).toEqual(['first-lesson', 'course', 'perfect', 'pathway']);
    expect(s.minutes).toBe(60);
    expect(s.accuracy).toBe(50);
  });
});
