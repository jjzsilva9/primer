/** Parse a learner's numeric answer. Accepts 0.25, .25, -3, 1e-3, fractions like 1/4, and "2,500". */
export function parseNumeric(input: string): number | null {
  const s = input.trim().replace(/,/g, '').replace(/\s+/g, '');
  if (!s) return null;
  const frac = s.match(/^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\/([-+]?\d*\.?\d+(?:e[-+]?\d+)?)$/i);
  if (frac) {
    const d = Number(frac[2]);
    return d === 0 ? null : Number(frac[1]) / d;
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function numericCorrect(value: number, answer: number, tol?: number, tolPct?: number): boolean {
  const abs = tol ?? 0;
  const rel = tolPct ? (Math.abs(answer) * tolPct) / 100 : 0;
  return Math.abs(value - answer) <= Math.max(abs, rel, 1e-9);
}
