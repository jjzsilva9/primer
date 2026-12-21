// Build-time layout for the Metro theme's route map. One row (or column, when
// vertical) per strand; one column (row) per pathway step. A course whose
// prerequisites sit on another strand is joined to them by a 45° branch in its
// own line colour; a course fed by two or more lines is drawn as an interchange.
export interface MetroStep { index: number; title: string; hours: number; strand: string; prereqSteps: number[]; lessons: number; draft: boolean }
export interface MetroStrand { id: string; name: string; color: string }

const wrap = (t: string, n: number) => {
  const out: string[] = [];
  let line = '';
  for (const w of t.replace(/^Example:\s*/, '').split(/\s+/)) {
    if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out.slice(0, 3);
};

function rounded(pts: { x: number; y: number }[], r: number) {
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i - 1], c = pts[i], n = pts[i + 1];
    const l1 = Math.hypot(c.x - p.x, c.y - p.y), l2 = Math.hypot(n.x - c.x, n.y - c.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    if (rr < 1) { d += ` L${c.x} ${c.y}`; continue; }
    const s1 = { x: c.x - ((c.x - p.x) / l1) * rr, y: c.y - ((c.y - p.y) / l1) * rr };
    const s2 = { x: c.x + ((n.x - c.x) / l2) * rr, y: c.y + ((n.y - c.y) / l2) * rr };
    d += ` L${s1.x} ${s1.y} Q${c.x} ${c.y} ${s2.x} ${s2.y}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${last.x} ${last.y}`;
}

export function metroLayout(steps: MetroStep[], strands: MetroStrand[], vertical: boolean) {
  const used = strands.filter((s) => steps.some((x) => x.strand === s.id));
  const lane = new Map(used.map((s, i) => [s.id, i]));
  const colour = new Map(used.map((s) => [s.id, s.color]));
  const STEP = vertical ? 130 : 230;
  const LANE = vertical ? 56 : 140;
  const pad = vertical ? { x: 40, y: 60 } : { x: 90, y: 92 };
  const pos = (s: MetroStep) => {
    const a = pad.x + (vertical ? (lane.get(s.strand) ?? 0) * LANE : s.index * STEP);
    const b = pad.y + (vertical ? s.index * STEP : (lane.get(s.strand) ?? 0) * LANE);
    return { x: a, y: b };
  };
  const width = vertical ? pad.x + (used.length - 1) * LANE + 230 : pad.x * 2 + (steps.length - 1) * STEP;
  const height = vertical ? pad.y * 2 + (steps.length - 1) * STEP : pad.y + (used.length - 1) * LANE + 96;

  const paths: { d: string; color: string; branch?: boolean }[] = [];
  for (const s of used) {
    const on = steps.filter((x) => x.strand === s.id).map(pos);
    if (!on.length) continue;
    const first = on[0];
    const last = on[on.length - 1];
    const stub = 46;
    const d = vertical
      ? `M${first.x} ${first.y - stub} L${last.x} ${last.y + stub}`
      : `M${first.x - stub} ${first.y} L${last.x + stub} ${last.y}`;
    paths.push({ d, color: s.color });
  }
  // Branches from prerequisites on other strands: orthogonal with rounded
  // corners, drawn in the dependent course's colour; parallel branches into the
  // same station are offset so they don't sit on top of each other.
  for (const s of steps) {
    const others = s.prereqSteps.map((i) => steps[i]).filter((p) => p && p.strand !== s.strand);
    others.forEach((p, k) => {
      const a = pos(p);
      const b = pos(s);
      const off = (k - (others.length - 1) / 2) * 16;
      const pts = vertical
        ? [a, { x: a.x, y: b.y - STEP / 2 + off }, { x: b.x, y: b.y - STEP / 2 + off }, b]
        : [a, { x: b.x - STEP / 2 + off, y: a.y }, { x: b.x - STEP / 2 + off, y: b.y }, b];
      paths.push({ d: rounded(pts, 18), color: colour.get(s.strand) ?? '#888', branch: true });
    });
  }
  const stations = steps.map((s) => {
    const { x, y } = pos(s);
    const feeds = new Set(s.prereqSteps.map((i) => steps[i]?.strand).filter(Boolean));
    return { ...s, x, y, color: colour.get(s.strand) ?? '#888', interchange: feeds.size >= 2, lines: wrap(s.title, vertical ? 20 : 18) };
  });
  const labelX = pad.x + (used.length - 1) * LANE + 34;
  paths.sort((a, b) => Number(Boolean(b.branch)) - Number(Boolean(a.branch))); // branches underneath lines
  return { width, height, paths, stations, vertical, labelX };
}
