import { describe, it, expect } from 'vitest';
import { metroLayout, boxesOverlap, type MetroStep, type MetroStrand, type MetroLayout } from '../src/lib/metro';

const strand = (id: string, color = '#000'): MetroStrand => ({ id, name: id, color });
const step = (index: number, strandId: string, prereqSteps: number[] = [], title = `Course number ${index + 1}`): MetroStep =>
  ({ index, title, hours: 1, strand: strandId, prereqSteps, lessons: 1, draft: false });

const PATHWAYS: Record<string, { steps: MetroStep[]; strands: MetroStrand[] }> = {
  'probability to simulation (3 strands, interchange)': {
    strands: [strand('maths'), strand('code'), strand('interviews')],
    steps: [step(0, 'maths', [], 'Example: Probability & Python'), step(1, 'code', [0], 'Example: Monte Carlo simulation'), step(2, 'interviews', [0, 1], 'Example: Expected value in your head')],
  },
  'data science starter (shared course)': {
    strands: [strand('stats'), strand('code')],
    steps: [step(0, 'stats', [], 'Example: Probability & Python'), step(1, 'code', [], 'Example: Pandas in 10 minutes'), step(2, 'stats', [0, 1], 'Example: Reading a regression')],
  },
  'single strand': { strands: [strand('main')], steps: [step(0, 'main'), step(1, 'main', [0])] },
  'single course': { strands: [strand('main')], steps: [step(0, 'main')] },
  'synthetic 8 courses, 4 strands': {
    strands: [strand('a'), strand('b'), strand('c'), strand('d')],
    steps: [
      step(0, 'a'), step(1, 'b'), step(2, 'a', [0]), step(3, 'c', [1]),
      step(4, 'b', [1, 2]), step(5, 'd', [3]), step(6, 'c', [3, 4]), step(7, 'd', [5, 6], 'A capstone with a rather long course title indeed'),
    ],
  },
};

const isHorizontalOk = (m: MetroLayout) => m.lines.every((l) => (m.vertical ? l.from.x === l.to.x && l.from.y < l.to.y : l.from.y === l.to.y && l.from.x < l.to.x));

function checks(name: string, m: MetroLayout, steps: MetroStep[]) {
  it(`${name}: one straight, monotonic line per strand on its own track`, () => {
    const used = new Set(steps.map((s) => s.strand));
    expect(m.lines.map((l) => l.strand).sort()).toEqual([...used].sort());
    expect(isHorizontalOk(m)).toBe(true);
    const tracks = m.lines.map((l) => (m.vertical ? l.from.x : l.from.y));
    expect(new Set(tracks).size).toBe(tracks.length); // no two lines share a track → no overlapping segments
  });

  it(`${name}: stations sit on their own strand's line, in pathway order`, () => {
    for (const s of m.stations) {
      const l = m.lines.find((x) => x.strand === s.strand)!;
      if (m.vertical) { expect(s.x).toBe(l.from.x); expect(s.y).toBeGreaterThanOrEqual(l.from.y); expect(s.y).toBeLessThanOrEqual(l.to.y); }
      else { expect(s.y).toBe(l.from.y); expect(s.x).toBeGreaterThanOrEqual(l.from.x); expect(s.x).toBeLessThanOrEqual(l.to.x); }
    }
    const along = m.stations.map((s) => (m.vertical ? s.y : s.x));
    expect([...along].sort((a, b) => a - b)).toEqual(along);
  });

  it(`${name}: every line starts at a station on its own strand or inside an interchange it feeds`, () => {
    for (const l of m.lines) {
      const startAlong = m.vertical ? l.from.y : l.from.x;
      const own = m.stations.filter((s) => s.strand === l.strand).map((s) => (m.vertical ? s.y : s.x));
      const pillsHere = m.stations.filter((s) => s.pill && (m.vertical ? s.y : s.x) === startAlong);
      const ok = l.capStart ? Math.abs(startAlong - Math.min(...own) + 34) < 1e-6 : pillsHere.length > 0;
      expect(ok).toBe(true);
    }
  });

  it(`${name}: cross-strand prerequisites become interchanges spanning every feeding track`, () => {
    for (const s of steps) {
      const cross = s.prereqSteps.filter((p) => steps[p].strand !== s.strand);
      const st = m.stations[s.index];
      expect(st.interchange).toBe(cross.length > 0);
      if (!st.pill) continue;
      for (const p of cross) {
        const l = m.lines.find((x) => x.strand === steps[p].strand)!;
        const track = m.vertical ? l.from.x : l.from.y;
        const [lo, hi] = m.vertical ? [st.pill.x, st.pill.x + st.pill.w] : [st.pill.y, st.pill.y + st.pill.h];
        expect(track).toBeGreaterThan(lo);
        expect(track).toBeLessThan(hi);
        // the feeding line reaches the interchange
        expect(m.vertical ? l.to.y : l.to.x).toBeGreaterThanOrEqual(m.vertical ? st.y : st.x);
      }
    }
  });

  it(`${name}: labels don't collide with each other, lines or stations`, () => {
    const boxes = m.stations.map((s) => s.label.box);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(boxesOverlap(boxes[i], boxes[j]), `labels ${i}/${j}`).toBe(false);
    for (const s of m.stations) {
      for (const l of m.lines) {
        const lb = { x: Math.min(l.from.x, l.to.x) - 5, y: Math.min(l.from.y, l.to.y) - 5, w: Math.abs(l.to.x - l.from.x) + 10, h: Math.abs(l.to.y - l.from.y) + 10 };
        expect(boxesOverlap(s.label.box, lb), `label ${s.index} vs line ${l.strand}`).toBe(false);
      }
      for (const o of m.stations) {
        const ob = o.pill ?? { x: o.x - 12, y: o.y - 12, w: 24, h: 24 };
        expect(boxesOverlap(s.label.box, ob), `label ${s.index} vs station ${o.index}`).toBe(false);
      }
      expect(s.lines.length).toBeLessThanOrEqual(2);
    }
    for (const s of m.stations) { expect(s.label.box.x).toBeGreaterThanOrEqual(0); expect(s.label.box.y).toBeGreaterThanOrEqual(0); expect(s.label.box.x + s.label.box.w).toBeLessThanOrEqual(m.width); }
  });
}

describe('metroLayout', () => {
  for (const [name, p] of Object.entries(PATHWAYS)) {
    for (const vertical of [false, true]) checks(`${name} (${vertical ? 'vertical' : 'horizontal'})`, metroLayout(p.steps, p.strands, vertical), p.steps);
  }

  it('single-course strands still get a stub line with terminus caps', () => {
    const m = metroLayout(PATHWAYS['single course'].steps, PATHWAYS['single course'].strands, false);
    expect(m.lines).toHaveLength(1);
    expect(m.lines[0].to.x - m.lines[0].from.x).toBeGreaterThan(40);
    expect(m.lines[0].capStart && m.lines[0].capEnd).toBe(true);
  });

  it('orders tracks so interchanges do not sit on unrelated lines', () => {
    const m = metroLayout(PATHWAYS['synthetic 8 courses, 4 strands'].steps, PATHWAYS['synthetic 8 courses, 4 strands'].strands, false);
    for (const s of m.stations.filter((x) => x.pill)) {
      for (const l of m.lines) {
        const inside = l.from.y > s.pill!.y && l.from.y < s.pill!.y + s.pill!.h && l.from.x <= s.x && l.to.x >= s.x;
        const feeds = l.strand === s.strand || PATHWAYS['synthetic 8 courses, 4 strands'].steps[s.index].prereqSteps.some((p) => PATHWAYS['synthetic 8 courses, 4 strands'].steps[p].strand === l.strand);
        if (inside && !feeds) throw new Error(`interchange ${s.index} covers unrelated line ${l.strand}`);
      }
    }
  });
});
