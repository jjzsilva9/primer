import { useEffect, useRef, useState } from 'react';
import CodeEditor from './CodeEditor';
import { runPython, warmUp, type RunResult } from '../lib/python-runner';
import { isDone, markDone, kv } from '../lib/progress';

interface Props {
  id: string;
  title: string;
  difficulty: string;
  promptHtml: string;
  starter: string;
  solution: string;
  tests: { name: string; code: string; hidden: boolean }[];
  hintsHtml: string[];
  packages: string[];
  indexURL: string;
  timeoutSeconds: number;
}

type Phase = 'idle' | 'running' | 'done' | 'error';

export default function ExerciseRunner(p: Props) {
  const storageKey = `code:${p.id}`;
  const [code, setCode] = useState(p.starter);
  const [phase, setPhase] = useState<Phase>('idle');
  const [status, setStatus] = useState('');
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [passed, setPassed] = useState(false);
  const warmed = useRef(false);
  const isMac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform);

  useEffect(() => {
    const saved = kv.get(storageKey);
    if (saved !== null && saved !== p.starter) setCode(saved);
    setPassed(isDone(`ex:${p.id}`));
  }, []);

  const onChange = (v: string) => {
    setCode(v);
    if (v === p.starter) kv.remove(storageKey);
    else kv.set(storageKey, v);
  };

  const warm = () => {
    if (warmed.current) return;
    warmed.current = true;
    warmUp(p.indexURL).catch(() => (warmed.current = false));
  };

  const run = async () => {
    if (phase === 'running') return;
    setPhase('running');
    setError(null);
    try {
      const r = await runPython({
        indexURL: p.indexURL,
        code,
        tests: p.tests.map(({ name, code }) => ({ name, code })),
        packages: p.packages,
        timeoutMs: p.timeoutSeconds * 1000,
        onStatus: setStatus,
      });
      setResult(r);
      setPhase('done');
      if (r.ok && r.passed === r.total) {
        markDone(`ex:${p.id}`);
        setPassed(true);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const offline = /importScripts|NetworkError|Failed to fetch|failed to load|Load failed/i.test(msg);
      setError(
        offline
          ? `Couldn't load the Python runtime (Pyodide) from ${new URL(p.indexURL).host}. Check your connection or any content blockers, then try again.`
          : msg,
      );
      setResult(null);
      setPhase('error');
      warmed.current = false;
    } finally {
      setStatus('');
    }
  };

  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/x-python' }));
    a.download = `${p.id}.py`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const reset = () => {
    if (code !== p.starter && !confirm('Replace your code with the starter code?')) return;
    onChange(p.starter);
    setResult(null);
  };

  const allPassed = result?.ok && result.passed === result.total;

  return (
    <section className={`exercise ${passed ? 'is-passed' : ''}`} aria-labelledby={`ex-${p.id}-title`} onFocus={warm} onPointerEnter={warm}>
      <header className="exercise__head">
        <span className="eyebrow">Exercise</span>
        <h3 id={`ex-${p.id}-title`}>{p.title}</h3>
        <span className={`pill pill--${p.difficulty}`}>{p.difficulty}</span>
        {passed && <span className="pill pill--ok" title="All tests passed">✓ Solved</span>}
      </header>
      <div className="exercise__prompt prose-sm" dangerouslySetInnerHTML={{ __html: p.promptHtml }} />

      <div className="exercise__editor">
        <CodeEditor value={code} onChange={onChange} onRun={run} label={`Code editor for ${p.title}`} />
      </div>

      <div className="exercise__toolbar">
        <button className="btn btn--primary" onClick={run} disabled={phase === 'running'}>
          {phase === 'running' ? <span className="spinner" aria-hidden /> : <span aria-hidden>▶</span>}
          {phase === 'running' ? 'Running' : 'Run tests'}
          <kbd>{isMac ? '⌘' : 'Ctrl'}↵</kbd>
        </button>
        <button className="btn btn--ghost" onClick={reset}>Reset</button>
        <button className="btn btn--ghost" onClick={copy} title="Copy your code">{copied ? 'Copied' : 'Copy'}</button>
        <button className="btn btn--ghost" onClick={download} title="Download your code as a .py file">Download .py</button>
        <span className="spacer" />
        {p.hintsHtml.length > 0 && (
          <button className="btn btn--ghost" onClick={() => setHintsShown((n) => Math.min(n + 1, p.hintsHtml.length))} disabled={hintsShown >= p.hintsHtml.length}>
            {hintsShown === 0 ? 'Get a hint' : hintsShown < p.hintsHtml.length ? 'Next hint' : 'No more hints'}
            <span className="muted"> {hintsShown}/{p.hintsHtml.length}</span>
          </button>
        )}
        <button
          className="btn btn--ghost"
          onClick={() => setShowSolution((s) => s || confirm('Reveal the solution? Try a hint first if you haven\u2019t.'))}
          aria-expanded={showSolution}
        >
          {showSolution ? 'Solution shown' : 'Show solution'}
        </button>
      </div>

      <div className="exercise__output" aria-live="polite">
        {phase === 'running' && <p className="status">{status || 'Working…'}</p>}
        {phase === 'error' && error && (
          <div className="callout callout--warning">
            <strong>Python couldn't run.</strong> {error}
          </div>
        )}
        {result && phase !== 'running' && (
          <>
            {allPassed ? (
              <p className="result result--ok">All {result.total} tests passed. Nice work.</p>
            ) : (
              <p className="result result--bad">
                {result.ok ? `${result.passed}/${result.total} tests passed.` : 'Your code raised an error.'}
              </p>
            )}
            {result.error && <pre className="console console--error">{result.error}</pre>}
            {result.stdout && (
              <>
                <div className="console-label">Output</div>
                <pre className="console">{result.stdout}</pre>
              </>
            )}
            <ul className="tests">
              {result.results.map((r, i) => (
                <li key={i} className={r.passed ? 'pass' : 'fail'}>
                  <span className="mark" aria-label={r.passed ? 'passed' : 'failed'}>{r.passed ? '✓' : '✗'}</span>
                  <span>
                    {p.tests[i]?.hidden ? `Hidden test ${i + 1}` : r.name}
                    {!r.passed && r.message && <span className="tests__msg">{r.message}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {hintsShown > 0 && (
        <ol className="hints">
          {p.hintsHtml.slice(0, hintsShown).map((h, i) => (
            <li key={i}>
              <span className="hints__n">Hint {i + 1}</span>
              <div dangerouslySetInnerHTML={{ __html: h }} />
            </li>
          ))}
        </ol>
      )}

      {showSolution && (
        <div className="solution">
          <div className="solution__head">
            <strong>Reference solution</strong>
            <button className="btn btn--ghost btn--sm" onClick={() => onChange(p.solution)}>Copy into editor</button>
          </div>
          <CodeEditor value={p.solution} onChange={() => {}} readOnly label={`Solution for ${p.title}`} />
        </div>
      )}
    </section>
  );
}
