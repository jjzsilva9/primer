import { useEffect, useMemo, useRef, useState } from 'react';
import { load, recordTest } from '../lib/progress';
import { parseNumeric, numericCorrect } from '../lib/numeric';

export type TestQuestion =
  | { type: 'mcq'; promptHtml: string; optionsHtml: string[]; answer: number[]; multi: boolean; explanationHtml: string; points: number }
  | { type: 'numeric'; promptHtml: string; answer: number; tolerance?: number; tolerancePct?: number; unit?: string; displayAnswer?: string; explanationHtml: string; points: number };

interface Props {
  testId: string;
  title: string;
  durationMinutes: number;
  passMark: number;
  shuffle: boolean;
  questions: TestQuestion[];
}

type Answer = number[] | string;
type Phase = 'intro' | 'running' | 'review';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function isCorrect(q: TestQuestion, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (q.type === 'mcq') {
    const sel = a as number[];
    return sel.length === q.answer.length && sel.every((x) => q.answer.includes(x));
  }
  const v = parseNumeric(a as string);
  return v !== null && numericCorrect(v, q.answer, q.tolerance, q.tolerancePct);
}

const answered = (a: Answer | undefined) => (Array.isArray(a) ? a.length > 0 : Boolean(a && a.trim()));

export default function MockTest(p: Props) {
  const total = p.durationMinutes * 60;
  const [phase, setPhase] = useState<Phase>('intro');
  const [order, setOrder] = useState<number[]>(() => p.questions.map((_, i) => i));
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [flags, setFlags] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState(total);
  const [best, setBest] = useState<number | null>(null);
  const endAt = useRef(0);
  const submitted = useRef(false);

  useEffect(() => {
    const r = load().tests[p.testId];
    setBest(r ? r.best : null);
  }, [phase]);

  const start = () => {
    const o = p.questions.map((_, i) => i);
    if (p.shuffle) for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    setOrder(o);
    setAnswers({});
    setFlags({});
    setIdx(0);
    setLeft(total);
    submitted.current = false;
    endAt.current = Date.now() + total * 1000;
    setPhase('running');
  };

  const score = useMemo(() => {
    const max = p.questions.reduce((s, q) => s + q.points, 0);
    const got = p.questions.reduce((s, q, i) => s + (isCorrect(q, answers[i]) ? q.points : 0), 0);
    return { got, max, pct: max ? (100 * got) / max : 0 };
  }, [answers, p.questions]);

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    recordTest(p.testId, score.pct, score.pct >= p.passMark);
    setPhase('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Countdown, based on wall-clock time so background tabs stay accurate.
  useEffect(() => {
    if (phase !== 'running') return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) submit();
    }, 250);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => { clearInterval(t); window.removeEventListener('beforeunload', warn); };
  }, [phase, score]);

  const qi = order[idx];
  const q = p.questions[qi];
  const setAns = (a: Answer) => setAnswers((s) => ({ ...s, [qi]: a }));
  const nAnswered = order.filter((i) => answered(answers[i])).length;

  if (phase === 'intro') {
    return (
      <div className="mock mock--intro">
        <dl className="stats">
          <div><dt>Questions</dt><dd>{p.questions.length}</dd></div>
          <div><dt>Time limit</dt><dd>{p.durationMinutes} min</dd></div>
          <div><dt>Pass mark</dt><dd>{p.passMark}%</dd></div>
          <div><dt>Your best</dt><dd>{best === null ? '—' : `${Math.round(best)}%`}</dd></div>
        </dl>
        <ul className="mock__rules">
          <li>The timer starts when you press Start and the test submits itself when time runs out.</li>
          <li>Numeric answers accept decimals or fractions such as <code>3/8</code>.</li>
          <li>You can move between questions and flag ones to revisit before submitting.</li>
        </ul>
        <button className="btn btn--primary btn--lg" onClick={start}>Start test</button>
      </div>
    );
  }

  if (phase === 'review') {
    const passed = score.pct >= p.passMark;
    return (
      <div className="mock mock--review">
        <div className={`scorecard ${passed ? 'is-pass' : 'is-fail'}`}>
          <div className="scorecard__ring" style={{ ['--pct' as string]: `${score.pct}%` }}>
            <span>{Math.round(score.pct)}%</span>
          </div>
          <div>
            <h2>{passed ? 'Passed' : 'Not passed yet'}</h2>
            <p>
              {score.got} / {score.max} points · pass mark {p.passMark}% · time used {fmt(total - left)}
            </p>
            <div className="row">
              <button className="btn btn--primary" onClick={start}>Retake test</button>
            </div>
          </div>
        </div>
        <h3 className="review-title">Review your answers</h3>
        <ol className="review">
          {order.map((i, n) => {
            const rq = p.questions[i];
            const a = answers[i];
            const ok = isCorrect(rq, a);
            return (
              <li key={i} className={ok ? 'is-right' : 'is-wrong'}>
                <div className="review__head">
                  <span className="review__n">Q{n + 1}</span>
                  <span className={`pill ${ok ? 'pill--ok' : 'pill--bad'}`}>{ok ? '✓ Correct' : answered(a) ? '✗ Incorrect' : '— Unanswered'}</span>
                </div>
                <div dangerouslySetInnerHTML={{ __html: rq.promptHtml }} />
                {rq.type === 'mcq' ? (
                  <ul className="review__opts">
                    {rq.optionsHtml.map((o, j) => (
                      <li key={j} className={`${rq.answer.includes(j) ? 'is-answer' : ''} ${(a as number[] | undefined)?.includes(j) ? 'is-chosen' : ''}`}>
                        <span className="option__letter">{String.fromCharCode(65 + j)}</span>
                        <span dangerouslySetInnerHTML={{ __html: o }} />
                        {(a as number[] | undefined)?.includes(j) && <em className="muted"> your answer</em>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="review__num">
                    Your answer: <strong>{answered(a) ? (a as string) : '—'}</strong> · Correct: <strong>{rq.displayAnswer ?? rq.answer}{rq.unit ? ` ${rq.unit}` : ''}</strong>
                    {(rq.tolerance || rq.tolerancePct) && <span className="muted"> (±{rq.tolerancePct ? `${rq.tolerancePct}%` : rq.tolerance})</span>}
                  </p>
                )}
                {rq.explanationHtml && <div className="quiz__explain" dangerouslySetInnerHTML={{ __html: rq.explanationHtml }} />}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const low = left <= 30;
  const numVal = q.type === 'numeric' ? (answers[qi] as string | undefined) ?? '' : '';
  const parsed = q.type === 'numeric' && numVal.trim() ? parseNumeric(numVal) : null;

  return (
    <div className="mock mock--running">
      <div className="mock__bar">
        <div className={`timer ${low ? 'is-low' : ''}`} role="timer" aria-live={low ? 'assertive' : 'off'}>
          <span aria-hidden>⏱</span> {fmt(left)}
          <span className="timer__track"><span style={{ width: `${(100 * left) / total}%` }} /></span>
        </div>
        <span className="muted">{nAnswered}/{order.length} answered</span>
        <button className="btn btn--primary btn--sm" onClick={() => (nAnswered < order.length ? confirm(`You have ${order.length - nAnswered} unanswered question(s). Submit anyway?`) : true) && submit()}>
          Submit
        </button>
      </div>

      <nav className="qnav" aria-label="Questions">
        {order.map((i, n) => (
          <button
            key={i}
            className={`qnav__b ${n === idx ? 'is-current' : ''} ${answered(answers[i]) ? 'is-answered' : ''} ${flags[i] ? 'is-flagged' : ''}`}
            onClick={() => setIdx(n)}
            aria-current={n === idx}
            aria-label={`Question ${n + 1}${answered(answers[i]) ? ', answered' : ''}${flags[i] ? ', flagged' : ''}`}
          >
            {n + 1}
          </button>
        ))}
      </nav>

      <div className="mock__q">
        <div className="mock__qhead">
          <span className="eyebrow">Question {idx + 1} of {order.length}{q.points !== 1 ? ` · ${q.points} points` : ''}</span>
          <button className={`btn btn--ghost btn--sm ${flags[qi] ? 'is-on' : ''}`} onClick={() => setFlags((f) => ({ ...f, [qi]: !f[qi] }))} aria-pressed={Boolean(flags[qi])}>
            ⚑ {flags[qi] ? 'Flagged' : 'Flag'}
          </button>
        </div>
        <div className="quiz__q" dangerouslySetInnerHTML={{ __html: q.promptHtml }} />
        {q.type === 'mcq' ? (
          <div className="quiz__options" role={q.multi ? 'group' : 'radiogroup'}>
            {q.multi && <p className="muted small">Select all that apply.</p>}
            {q.optionsHtml.map((html, j) => {
              const sel = ((answers[qi] as number[]) ?? []).includes(j);
              return (
                <label key={j} className={`option ${sel ? 'is-selected' : ''}`}>
                  <input
                    type={q.multi ? 'checkbox' : 'radio'}
                    name={`mock-${qi}`}
                    checked={sel}
                    onChange={() => {
                      const cur = (answers[qi] as number[]) ?? [];
                      setAns(q.multi ? (sel ? cur.filter((x) => x !== j) : [...cur, j]) : [j]);
                    }}
                  />
                  <span className="option__letter" aria-hidden>{String.fromCharCode(65 + j)}</span>
                  <span className="option__text" dangerouslySetInnerHTML={{ __html: html }} />
                </label>
              );
            })}
          </div>
        ) : (
          <div className="numeric">
            <label className="numeric__field">
              <span className="sr-only">Your answer</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Your answer"
                value={numVal}
                onChange={(e) => setAns(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && idx < order.length - 1 && setIdx(idx + 1)}
              />
              {q.unit && <span className="numeric__unit">{q.unit}</span>}
            </label>
            {numVal.trim() && (
              <span className={`small ${parsed === null ? 'result--bad' : 'muted'}`}>
                {parsed === null ? 'Not a number — use e.g. 0.375 or 3/8' : `= ${+parsed.toPrecision(10)}`}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mock__nav">
        <button className="btn btn--ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← Previous</button>
        {idx < order.length - 1 ? (
          <button className="btn btn--primary" onClick={() => setIdx(idx + 1)}>Next →</button>
        ) : (
          <button className="btn btn--primary" onClick={() => (nAnswered < order.length ? confirm(`You have ${order.length - nAnswered} unanswered question(s). Submit anyway?`) : true) && submit()}>
            Submit test
          </button>
        )}
      </div>
    </div>
  );
}
