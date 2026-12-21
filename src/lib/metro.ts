// Build-time layout for the Metro theme's route map (pure, unit-tested in
// tests/metro.test.ts).
//
// Model
//   - One track per strand (a row when horizontal, a column when vertical).
//   - One column per pathway step, so the map reads in learning order.
//   - Each strand is ONE continuous straight line along its own track, from its
//     first station to its last. Lines never leave their track, so they can't
//     overlap or double back.
//   - A course whose prerequisites sit on other strands is an INTERCHANGE: its
//     station is a capsule spanning the tracks of every strand involved, and
//     each feeding line is extended along its own track to that capsule.
//   - Track order is chosen (exhaustively for ≤ 7 strands) so interchange
//     capsules cross as few unrelated lines as possible.
//   - Lines end with a short stub and a terminus cap, unless they end inside an
//     interchange capsule.
//   - Labels are placed by trying candidate positions and rejecting any whose
//     box overlaps a line, station, capsule or another label.
import { hrs } from './roman';

export interface MetroStep { index: number; title: string; hours: number; strand: string; prereqSteps: number[]; lessons: number; draft: boolean }
export interface MetroStrand { id: string; name: string; color: string }
export interface Pt { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }
export interface MetroLine { strand: string; color: string; from: Pt; to: Pt; capStart: boolean; capEnd: boolean }
export interface MetroStation {
  index: number; title: string; hours: number; draft: boolean; strand: string; color: string;
  x: number; y: number; interchange: boolean;
  /** Capsule for interchanges (covers all involved tracks), else null. */
  pill: Box | null;
  lines: string[]; sub: string;
  label: { x: number; y: number; anchor: 'start' | 'middle'; box: Box };
  tag: { x: number; y: number; box: Box };
}
export interface MetroLayout { width: number; height: number; vertical: boolean; lines: MetroLine[]; stations: MetroStation[]; tracks: { strand: string; pos: number }[] }

const FONT = 15, SUB = 13, LINE_H = 19, CHAR_W = 8.1, SUB_W = 6.6;
const R = 12;        // station radius
const PILL = 28;     // capsule thickness
const STUB = 34;     // line overrun past end stations
const TAG_W = 96, TAG_H = 24;

export function wrapTitle(t: string, n: number): string[] {
  const words = t.replace(/^Example:\s*/, '').split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  if (out.length > 2) out.splice(1, out.length - 1, out.slice(1).join(' ').slice(0, n - 1).trimEnd() + '…');
  return out;
}

export const boxesOverlap = (a: Box, b: Box, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
const area = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

/** Interchange groups: for each step, the strands that feed it (incl. its own). */
function feeders(steps: MetroStep[]) {
  return steps.map((s) => {
    const set = new Set<string>([s.strand]);
    for (const p of s.prereqSteps) if (steps[p] && p < s.index) set.add(steps[p].strand);
    return set;
  });
}

function chooseOrder(steps: MetroStep[], used: string[]): string[] {
  if (used.length <= 2 || used.length > 7) return used;
  const feed = feeders(steps);
  // Column extent of each strand's line (stations + interchanges it feeds).
  const extent = (id: string) => {
    const cols = steps.filter((s, i) => s.strand === id || feed[i].has(id)).map((s) => s.index);
    return [Math.min(...cols), Math.max(...cols)];
  };
  const ext = new Map(used.map((id) => [id, extent(id)]));
  let best = used, bestCost = Infinity;
  for (const order of permutations(used)) {
    const pos = new Map(order.map((id, i) => [id, i]));
    let cost = 0;
    steps.forEach((s, i) => {
      if (feed[i].size < 2) return;
      const rows = [...feed[i]].map((id) => pos.get(id)!);
      const lo = Math.min(...rows), hi = Math.max(...rows);
      for (const id of order) {
        const r = pos.get(id)!;
        const [a, b] = ext.get(id)!;
        if (r > lo && r < hi && !feed[i].has(id) && s.index >= a && s.index <= b) cost += 10; // capsule over an unrelated line
        if (r > lo && r < hi && !feed[i].has(id)) cost += 1; // capsule spans an unused track
      }
      cost += hi - lo; // keep interchanges compact
    });
    // prefer the author's order on ties
    cost += order.reduce((c, id, i) => c + Math.abs(i - used.indexOf(id)) * 0.01, 0);
    if (cost < bestCost) { bestCost = cost; best = order; }
  }
  return best;
}

export function metroLayout(steps: MetroStep[], strands: MetroStrand[], vertical: boolean): MetroLayout {
  const declared = strands.map((s) => s.id);
  const usedIds = [...new Set(steps.map((s) => s.strand))].sort((a, b) => (declared.indexOf(a) + 1 || 99) - (declared.indexOf(b) + 1 || 99));
  const order = chooseOrder(steps, usedIds);
  const colour = new Map(strands.map((s) => [s.id, s.color]));
  const feed = feeders(steps);

  const STEP = vertical ? 112 : 220;   // distance between steps along the direction of travel
  const LANE = vertical ? 46 : 120;    // distance between tracks
  const lane = new Map(order.map((id, i) => [id, i]));
  const head = vertical ? 24 : 74;     // room for labels/tags before the first track/step
  const lead = vertical ? 46 : 110;    // room before the first step
  const along = (i: number) => lead + i * STEP;
  const across = (id: string) => head + (lane.get(id) ?? 0) * LANE;
  const at = (i: number, id: string): Pt => (vertical ? { x: across(id), y: along(i) } : { x: along(i), y: across(id) });

  // Lines: one per strand along its own track.
  const lines: MetroLine[] = order.map((id) => {
    const own = steps.filter((s) => s.strand === id).map((s) => s.index);
    const fed = steps.filter((s, i) => s.strand !== id && feed[i].has(id)).map((s) => s.index);
    const first = Math.min(...own, ...fed);
    const lastOwn = Math.max(...own);
    const lastFed = fed.length ? Math.max(...fed) : -1;
    const endsInCapsule = lastFed > lastOwn;
    const last = Math.max(lastOwn, lastFed);
    const a = at(first, id), b = at(last, id);
    const startsInCapsule = !own.includes(first);
    const k = (p: Pt, d: number) => (vertical ? { x: p.x, y: p.y + d } : { x: p.x + d, y: p.y });
    return {
      strand: id,
      color: colour.get(id) ?? '#888',
      from: startsInCapsule ? a : k(a, -STUB),
      to: endsInCapsule ? b : k(b, STUB),
      capStart: !startsInCapsule,
      capEnd: !endsInCapsule,
    };
  });

  const stations: MetroStation[] = steps.map((s, i) => {
    const p = at(s.index, s.strand);
    const tracks = [...feed[i]].map(across);
    const interchange = feed[i].size >= 2;
    let pill: Box | null = null;
    if (interchange) {
      const lo = Math.min(...tracks) - PILL / 2, hi = Math.max(...tracks) + PILL / 2;
      const c = along(s.index) - PILL / 2;
      pill = vertical ? { x: lo, y: c, w: hi - lo, h: PILL } : { x: c, y: lo, w: PILL, h: hi - lo };
    }
    return {
      index: s.index, title: s.title, hours: s.hours, draft: s.draft, strand: s.strand, color: colour.get(s.strand) ?? '#888',
      x: p.x, y: p.y, interchange, pill,
      lines: wrapTitle(s.title, vertical ? 22 : 20),
      sub: s.draft ? 'planned' : `${hrs(s.hours)}${interchange ? ' · interchange' : ''}`,
      label: { x: 0, y: 0, anchor: 'middle', box: { x: 0, y: 0, w: 0, h: 0 } },
      tag: { x: 0, y: 0, box: { x: 0, y: 0, w: 0, h: 0 } },
    };
  });

  // Obstacles: line bodies and station shapes.
  const obstacles: Box[] = [];
  for (const l of lines) {
    const x = Math.min(l.from.x, l.to.x) - 6, y = Math.min(l.from.y, l.to.y) - 6;
    obstacles.push({ x, y, w: Math.abs(l.to.x - l.from.x) + 12, h: Math.abs(l.to.y - l.from.y) + 12 });
  }
  for (const s of stations) obstacles.push(s.pill ?? { x: s.x - R - 3, y: s.y - R - 3, w: 2 * R + 6, h: 2 * R + 6 });
  // Include the 'current' ring (r = 22 / pill + 9) so labels never touch it.
  const shapeOf = (s: MetroStation): Box => (s.pill ? { x: s.pill.x - 8, y: s.pill.y - 8, w: s.pill.w + 16, h: s.pill.h + 16 } : { x: s.x - 22, y: s.y - 22, w: 44, h: 44 });

  // Label + "You are here" tag placement.
  const placed: Box[] = [];
  const labelRight = head + (order.length - 1) * LANE + 30;
  for (const s of stations) {
    const textW = Math.max(...s.lines.map((l) => l.length * CHAR_W), s.sub.length * SUB_W);
    const h = s.lines.length * LINE_H + SUB + 6;
    const shape = shapeOf(s);
    const cands: { x: number; y: number; anchor: 'start' | 'middle'; box: Box; tag: Box }[] = [];
    if (vertical) {
      // Labels in a column to the right of every track, aligned with the step.
      const x = labelRight;
      const y = s.y - (h - 6) / 2 + FONT - 2;
      const box = { x, y: y - FONT, w: Math.max(textW, TAG_W), h };
      cands.push({ x, y, anchor: 'start', box, tag: { x, y: box.y - TAG_H - 4, w: TAG_W, h: TAG_H } });
    } else {
      const below = { top: shape.y + shape.h + 6 };
      const above = { bottom: shape.y - 6 };
      const mk = (top: number) => ({ x: s.x, y: top + FONT, anchor: 'middle' as const, box: { x: s.x - textW / 2, y: top, w: textW, h } });
      const b = mk(below.top), a = mk(above.bottom - h);
      const tagAbove = { x: s.x - TAG_W / 2, y: shape.y - 4 - TAG_H, w: TAG_W, h: TAG_H };
      const tagBelow = { x: s.x - TAG_W / 2, y: shape.y + shape.h + 4, w: TAG_W, h: TAG_H };
      const first = s.index % 2 === 0 ? 'below' : 'above';
      const opts = [
        { ...b, tag: tagAbove, name: 'below' },
        { ...a, tag: tagBelow, name: 'above' },
      ].sort((p, q) => (p.name === first ? -1 : q.name === first ? 1 : 0));
      cands.push(...opts);
    }
    let best = cands[0], bestCost = Infinity;
    for (const c of cands) {
      let cost = 0;
      for (const o of [...obstacles, ...placed]) cost += area(c.box, o) + area(c.tag, o) * 0.5;
      if (c.box.y < 0) cost += 1e6;
      if (cost < bestCost) { bestCost = cost; best = c; }
      if (cost === 0) break;
    }
    s.label = { x: best.x, y: best.y, anchor: best.anchor, box: best.box };
    s.tag = { x: best.tag.x, y: best.tag.y, box: best.tag };
    placed.push(best.box);
    placed.push(best.tag);
  }

  // Canvas size covering everything (labels may stick out past the tracks).
  const all = [...obstacles, ...stations.flatMap((s) => [s.label.box, s.tag.box])];
  const minX = Math.min(0, ...all.map((b) => b.x)), minY = Math.min(0, ...all.map((b) => b.y));
  const maxX = Math.max(...all.map((b) => b.x + b.w)), maxY = Math.max(...all.map((b) => b.y + b.h));
  const dx = minX < 8 ? 8 - minX : 0, dy = minY < 8 ? 8 - minY : 0;
  if (dx || dy) {
    const sh = (p: { x: number; y: number }) => { p.x += dx; p.y += dy; };
    for (const l of lines) { sh(l.from); sh(l.to); }
    for (const s of stations) { sh(s); if (s.pill) sh(s.pill); sh(s.label); sh(s.label.box); sh(s.tag); sh(s.tag.box); }
  }
  return {
    width: Math.ceil(maxX + dx + 12),
    height: Math.ceil(maxY + dy + 12),
    vertical,
    lines,
    stations,
    tracks: order.map((id) => ({ strand: id, pos: across(id) + (vertical ? dx : dy) })),
  };
}
