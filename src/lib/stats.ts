// Pure statistics derived from progress (activity log, tests, completions).
import type { SiteProgress } from './progress-schema';

export const dayKey = (d: Date) => {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/**
 * Streaks with freezes. A day counts if anything was completed. Every 7
 * consecutive active days earn one freeze (at most 2 banked); a freeze is
 * spent automatically to cover a single missed day. Today being empty never
 * breaks the current streak (you still have time).
 */
export function streaks(activity: Record<string, number>, today = new Date()) {
  const days = Object.keys(activity).filter((d) => activity[d] > 0).sort();
  if (!days.length) return { current: 0, longest: 0, freezes: 0, frozenDays: [] as string[] };
  const active = new Set(days);
  let d = new Date(days[0] + 'T12:00:00');
  const end = dayKey(today);
  let streak = 0, longest = 0, freezes = 0, run = 0;
  const frozen: string[] = [];
  for (let k = dayKey(d); k <= end; d = addDays(d, 1), k = dayKey(d)) {
    if (active.has(k)) {
      streak++; run++;
      if (run % 7 === 0) freezes = Math.min(2, freezes + 1);
    } else if (k === end) {
      // today not done yet: streak stands
    } else if (freezes > 0 && streak > 0) {
      freezes--; frozen.push(k); run = 0;
    } else {
      streak = 0; run = 0;
    }
    longest = Math.max(longest, streak);
  }
  return { current: streak, longest, freezes, frozenDays: frozen };
}

/** Last `weeks` weeks as columns of 7 days (Mon..Sun), oldest first. */
export function heatmap(activity: Record<string, number>, weeks = 26, today = new Date()) {
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -dow - 7 * (weeks - 1));
  const cols: { date: string; count: number; future: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, w * 7 + i);
      const key = dayKey(day);
      col.push({ date: key, count: activity[key] ?? 0, future: day > today });
    }
    cols.push(col);
  }
  return cols;
}

export const level = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

export interface CourseInfo { id: string; title: string; lessons: { key: string; minutes: number }[] }
export interface PathwayInfo { id: string; title: string; courses: string[] }

export function summary(p: SiteProgress, courses: CourseInfo[], pathways: PathwayInfo[], today = new Date()) {
  const done = (k: string) => Boolean(p.done[k]);
  const keys = Object.keys(p.done);
  const lessons = keys.filter((k) => k.startsWith('lesson:')).length;
  const exercises = keys.filter((k) => k.startsWith('ex:')).length;
  const testsTaken = Object.keys(p.tests).length;
  const minutes = courses.flatMap((c) => c.lessons).filter((l) => done(l.key)).reduce((m, l) => m + l.minutes, 0);
  const quiz = Object.values(p.quizFirstTry);
  const accuracy = quiz.length ? Math.round((100 * quiz.filter(Boolean).length) / quiz.length) : null;
  const courseDone = (c: CourseInfo) => c.lessons.length > 0 && c.lessons.every((l) => done(l.key));
  const completedCourses = courses.filter(courseDone);
  const completedPathways = pathways.filter((pw) => pw.courses.length > 0 && pw.courses.every((id) => { const c = courses.find((x) => x.id === id); return c ? courseDone(c) : false; }));
  const st = streaks(p.activity, today);
  const anyTestPassed = Object.keys(p.done).some((k) => k.startsWith('test:'));
  const perfect = Object.values(p.tests).some((t) => t.best >= 100);
  const badges = [
    { id: 'first-lesson', title: 'First lesson', detail: 'Complete any lesson', unlocked: lessons > 0 },
    { id: 'course', title: 'Course complete', detail: 'Finish every lesson in a course', unlocked: completedCourses.length > 0 },
    { id: 'check', title: 'Check passed', detail: 'Pass a module check or mock test', unlocked: anyTestPassed },
    { id: 'perfect', title: 'Perfect test', detail: 'Score 100% on a mock test', unlocked: perfect },
    { id: 'pathway', title: 'Pathway complete', detail: 'Finish every course in a pathway', unlocked: completedPathways.length > 0 },
    { id: 'streak7', title: '7-day streak', detail: 'Learn on 7 days in a row', unlocked: st.longest >= 7 },
    { id: 'streak30', title: '30-day streak', detail: 'Learn on 30 days in a row', unlocked: st.longest >= 30 },
  ];
  return { lessons, exercises, testsTaken, minutes, accuracy, quizCount: quiz.length, streak: st, badges, completedCourses: completedCourses.length, completedPathways: completedPathways.length };
}
