// Client-side state for pathway views (all themes share it).
//
// Markup contract (rendered server-side by the pathway components):
//   <x data-pathway-root data-steps='[{course,title,href,keys:[...],lessons:[{key,title,href,meta}]}]'>
//     <x data-step="0">         gets is-done / is-current / is-locked (after current) / is-started
//     <x data-lesson="key">     gets is-done / is-current (first unfinished lesson of current course)
//     <x data-next="title|meta|course|href|step">   filled with the next lesson
//     <x data-pct>              overall % of lessons done ("23")
//     <x data-count>            "7 / 16" lessons done across the pathway
//   <x data-continue>           on the home page: filled from the first started, unfinished pathway
//   <x data-daily-goal data-goal="3">  sets --pct and [data-daily-text] from lessons done today
import { load, PROGRESS_EVENT, type Progress } from './progress';

interface Lesson { key: string; title: string; href: string; meta: string }
interface Step { course: string; title: string; href: string; keys: string[]; lessons: Lesson[] }

function stateOf(steps: Step[], p: Progress) {
  const done = (k: string) => Boolean(p.done[k]);
  const all = steps.flatMap((s) => s.keys);
  const n = all.filter(done).length;
  let current = steps.findIndex((s) => s.keys.length > 0 && s.keys.some((k) => !done(k)));
  const complete = current === -1;
  if (complete) current = steps.length - 1;
  const step = steps[current];
  const lesson = step?.lessons.find((l) => !done(l.key)) ?? step?.lessons[0];
  return { n, total: all.length, current, complete, started: n > 0, step, lesson };
}

function fill(scope: ParentNode, st: ReturnType<typeof stateOf>, index: number) {
  const set = (name: string, v: string) => scope.querySelectorAll<HTMLElement>(`[data-next="${name}"]`).forEach((el) => {
    if (el instanceof HTMLAnchorElement && name === 'href') el.href = v;
    else el.textContent = v;
  });
  scope.querySelectorAll<HTMLAnchorElement>('a[data-next-link]').forEach((a) => st.lesson && (a.href = st.lesson.href));
  if (st.lesson && st.step) {
    set('title', st.complete ? 'Pathway complete' : st.lesson.title);
    set('meta', st.complete ? 'Review any course, or start another pathway.' : st.lesson.meta);
    set('course', st.step.title);
    set('step', String(index + 1));
  }
  scope.querySelectorAll<HTMLElement>('[data-next-label]').forEach((el) => (el.textContent = st.complete ? 'Review' : st.started ? 'Continue' : 'Start'));
}

function render() {
  const p = load();
  const roots = [...document.querySelectorAll<HTMLElement>('[data-pathway-root]')];
  const states: { root: HTMLElement; st: ReturnType<typeof stateOf>; steps: Step[] }[] = [];
  for (const root of roots) {
    const steps: Step[] = JSON.parse(root.dataset.steps ?? '[]');
    const st = stateOf(steps, p);
    states.push({ root, st, steps });
    root.querySelectorAll<HTMLElement | SVGElement>('[data-step]').forEach((el) => {
      const i = Number(el.dataset.step);
      const s = steps[i];
      const doneN = s ? s.keys.filter((k) => p.done[k]).length : 0;
      const isDone = !!s && s.keys.length > 0 && doneN === s.keys.length;
      el.classList.toggle('is-done', isDone);
      el.classList.toggle('is-started', doneN > 0 && !isDone);
      el.classList.toggle('is-current', i === st.current && !st.complete);
      el.classList.toggle('is-locked', i > st.current);
      el.querySelectorAll<HTMLElement>('[data-step-count]').forEach((c) => (c.textContent = `${doneN} / ${s?.keys.length ?? 0}`));
      el.querySelectorAll<HTMLElement>('[data-step-pct]').forEach((c) => {
        const pct = s?.keys.length ? Math.round((100 * doneN) / s.keys.length) : 0;
        c.style.setProperty('--pct', `${pct}%`);
        if (c.dataset.stepPct === 'text') c.textContent = `${pct}%`;
      });
    });
    root.querySelectorAll<HTMLElement>('[data-lesson]').forEach((el) => {
      const k = el.dataset.lesson!;
      el.classList.toggle('is-done', Boolean(p.done[k]));
      el.classList.toggle('is-current', !st.complete && st.lesson?.key === k);
    });
    root.querySelectorAll<HTMLElement>('[data-pct]').forEach((el) => (el.textContent = String(st.total ? Math.round((100 * st.n) / st.total) : 0)));
    root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => (el.textContent = `${st.n} / ${st.total}`));
    fill(root, st, st.current);
  }
  const cont = document.querySelector<HTMLElement>('[data-continue]');
  if (cont && states.length) {
    const pick = states.find((s) => s.st.started && !s.st.complete) ?? states.find((s) => !s.st.complete) ?? states[0];
    cont.querySelectorAll<HTMLElement>('[data-continue-pathway]').forEach((el) => (el.textContent = pick.root.dataset.title ?? ''));
    fill(cont, pick.st, pick.st.current);
  }
  // Daily goal: lessons completed today.
  const today = new Date().toDateString();
  const todayN = Object.entries(p.done).filter(([k, t]) => k.startsWith('lesson:') && new Date(t).toDateString() === today).length;
  document.querySelectorAll<HTMLElement>('[data-daily-goal]').forEach((el) => {
    const goal = Number(el.dataset.goal ?? 3);
    el.style.setProperty('--pct', `${Math.min(100, (100 * todayN) / goal)}%`);
    el.querySelectorAll<HTMLElement>('[data-daily-text]').forEach((t) => (t.textContent = `${Math.min(todayN, goal)}/${goal}`));
    el.querySelectorAll<HTMLElement>('[data-daily-note]').forEach((t) => (t.textContent = todayN >= goal ? 'Goal reached today' : `${goal - todayN} more lesson${goal - todayN === 1 ? '' : 's'} to reach today's goal`));
  });
}

window.addEventListener(PROGRESS_EVENT, render);
window.addEventListener('storage', render);
render();
