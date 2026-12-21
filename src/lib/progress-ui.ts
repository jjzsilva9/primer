// Hydrates static markup with progress from localStorage. Included once by the
// base layout. Markup contract:
//   <x data-done-key="lesson:...">           gets class "is-done" when complete
//   <x data-progress data-keys="k1,k2,...">  sets --pct and fills [data-progress-label]
//   <x data-streak>                          text = current streak in days
//   <x data-test-best="course/test">         text = best score, e.g. "80%"
//   <button data-reset-progress>             clears all progress after confirm
import { load, streak, resetAll, PROGRESS_EVENT } from './progress';

function render() {
  const p = load();
  document.querySelectorAll<HTMLElement>('[data-done-key]').forEach((el) => {
    el.classList.toggle('is-done', Boolean(p.done[el.dataset.doneKey!]));
  });
  document.querySelectorAll<HTMLElement>('[data-progress]').forEach((el) => {
    const keys = (el.dataset.keys ?? '').split(',').filter(Boolean);
    const n = keys.filter((k) => p.done[k]).length;
    const pct = keys.length ? Math.round((100 * n) / keys.length) : 0;
    el.style.setProperty('--pct', `${pct}%`);
    el.setAttribute('aria-valuenow', String(pct));
    el.classList.toggle('is-complete', keys.length > 0 && n === keys.length);
    const label = el.querySelector<HTMLElement>('[data-progress-label]');
    if (label) label.textContent = el.dataset.format === 'count' ? `${n}/${keys.length}` : `${pct}%`;
  });
  const s = streak(p);
  document.querySelectorAll<HTMLElement>('[data-streak]').forEach((el) => {
    el.textContent = String(s);
    el.closest<HTMLElement>('[data-streak-wrap]')?.classList.toggle('is-active', s > 0);
  });
  document.querySelectorAll<HTMLElement>('[data-test-best]').forEach((el) => {
    const r = p.tests[el.dataset.testBest!];
    el.textContent = r ? `Best ${Math.round(r.best)}% · ${r.attempts} attempt${r.attempts === 1 ? '' : 's'}` : 'Not attempted';
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-reset-progress]').forEach((b) =>
  b.addEventListener('click', () => {
    if (confirm('Reset all progress stored in this browser? This cannot be undone.')) resetAll();
  }),
);

window.addEventListener(PROGRESS_EVENT, render);
window.addEventListener('storage', render);
render();
import './pathway-state';
