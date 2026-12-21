import { useEffect, useState } from 'react';
import { isDone, markDone, recordQuizFirstTry } from '../lib/progress';

interface Props {
  id: string;
  questionHtml: string;
  optionsHtml: string[];
  answer: number[];
  multi: boolean;
  explanationHtml: string;
}

export default function QuizCard({ id, questionHtml, optionsHtml, answer, multi, explanationHtml }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [solvedBefore, setSolvedBefore] = useState(false);
  const key = `quiz:${id}`;

  useEffect(() => setSolvedBefore(isDone(key)), []);

  const correct = checked && selected.length === answer.length && selected.every((s) => answer.includes(s));

  const check = (sel: number[]) => {
    setChecked(true);
    const ok = sel.length === answer.length && sel.every((s) => answer.includes(s));
    recordQuizFirstTry(id, ok);
    if (ok) {
      markDone(key);
      setSolvedBefore(true);
    }
  };

  const choose = (i: number) => {
    if (correct || revealed) return;
    if (multi) {
      setChecked(false);
      setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort()));
    } else {
      setSelected([i]);
      check([i]); // single-answer: instant feedback
    }
  };

  const locked = correct || revealed;
  const name = `quiz-${id}`;

  return (
    <fieldset className={`quiz ${correct ? 'is-correct' : ''}`}>
      <legend className="quiz__head">
        <span className="eyebrow">{multi ? 'Quiz · select all that apply' : 'Quiz'}</span>
        {solvedBefore && <span className="pill pill--ok">✓ Answered</span>}
      </legend>
      <div className="quiz__q" dangerouslySetInnerHTML={{ __html: questionHtml }} />
      <div className="quiz__options" role={multi ? 'group' : 'radiogroup'}>
        {optionsHtml.map((html, i) => {
          const isSel = selected.includes(i);
          const showRight = locked && answer.includes(i);
          const showWrong = checked && isSel && !answer.includes(i);
          return (
            <label key={i} className={`option ${isSel ? 'is-selected' : ''} ${showRight ? 'is-right' : ''} ${showWrong ? 'is-wrong' : ''}`}>
              <input
                type={multi ? 'checkbox' : 'radio'}
                name={name}
                checked={isSel}
                disabled={locked}
                onChange={() => choose(i)}
              />
              <span className="option__letter" aria-hidden>{String.fromCharCode(65 + i)}</span>
              <span className="option__text" dangerouslySetInnerHTML={{ __html: html }} />
            </label>
          );
        })}
      </div>
      <div className="quiz__foot" aria-live="polite">
        {multi && !locked && (
          <button className="btn btn--primary btn--sm" disabled={selected.length === 0} onClick={() => check(selected)}>
            Check answer
          </button>
        )}
        {checked && !correct && !revealed && (
          <>
            <span className="result result--bad">Not quite — try again.</span>
            <button className="btn btn--ghost btn--sm" onClick={() => setRevealed(true)}>Show answer</button>
          </>
        )}
        {correct && <span className="result result--ok">Correct!</span>}
      </div>
      {(correct || revealed) && explanationHtml && (
        <div className="quiz__explain" dangerouslySetInnerHTML={{ __html: explanationHtml }} />
      )}
    </fieldset>
  );
}
