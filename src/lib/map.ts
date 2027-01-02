// Where each logo of /agents/map/ goes. Worked out at build time, so the page ships plain
// positions. d3-force uses its own fixed random numbers: the same data gives the same map.
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import type { MapNode, Relation } from "./data.ts";

export interface Size {
  id: string;
  width: number;
  /** The room one logo and its name need. */
  cell: [number, number];
  /** How wide a letter of a name is, about. */
  letter: number;
  /** The length a tie aims for. */
  tie: number;
  /** The box for the largest group, and for the other groups of three or more. */
  main: [number, number];
  small: [number, number];
  /** How far apart the two of a pair stand, and the gap between groups. */
  pair: number;
  air: number;
}

export interface Tie {
  from: string;
  to: string;
  /** Without a relation: two products sold on one plan. */
  relation?: Relation;
}

type Spot = { x: number; y: number };
type Point = SimulationNodeDatum & { key: string; x: number; y: number };

/** The middle of the logo sits this far above the middle of the logo and its name. */
export const LIFT = 18;

/** A long name goes on two lines, broken where the longer line is shortest. */
export function linesOf(name: string): string[] {
  const words = name.split(" ");
  if (name.length < 12 || words.length < 2) return [name];
  const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  return breaks.reduce((a, b) => (Math.max(...b.map((l) => l.length)) < Math.max(...a.map((l) => l.length)) ? b : a));
}

/** Is this spot, seen from the middle of the logo, on the logo or on the name under it? */
function covered(x: number, y: number, name: string, letter: number): boolean {
  if (Math.hypot(x, y) < 27) return true;
  if (y < 10) return false;
  const lines = linesOf(name);
  return Math.abs(x) < (Math.max(...lines.map((l) => l.length)) * letter) / 2 + 5 && y < 26 + lines.length * 18;
}

export function tiesOf(nodes: MapNode[], relations: Relation[]): Tie[] {
  const ties: Tie[] = relations.map((relation) => ({ from: relation.from, to: relation.to, relation }));
  const tied = new Set(ties.map((t) => [t.from, t.to].sort().join(" ")));
  const keys = new Set(nodes.map((n) => n.key));
  for (const n of nodes) {
    if (!n.agent || n.agent === n.key || !keys.has(n.agent)) continue;
    if (!tied.has([n.key, n.agent].sort().join(" "))) ties.push({ from: n.agent, to: n.key });
  }
  return ties;
}

/** One try at placing things that are all tied together, in a box of W by H. */
function settle(nodes: MapNode[], ties: Tie[], { cell, tie }: Size, W: number, H: number, spin: number): Map<string, Point> {
  const points: Point[] = nodes.map((n, i) => {
    const turn = i * 2.4 + spin;
    const far = Math.sqrt((i + 0.5) / nodes.length) / 2;
    return { key: n.key, x: W / 2 + Math.cos(turn) * far * W, y: H / 2 + Math.sin(turn) * far * H };
  });
  const at = new Map(points.map((p) => [p.key, p]));
  const inside = () => {
    for (const p of points) {
      p.x = Math.min(W - cell[0] / 2, Math.max(cell[0] / 2, p.x));
      p.y = Math.min(H - cell[1] / 2, Math.max(cell[1] / 2, p.y));
    }
  };
  // Names are wide and short, so neighbours are kept apart as boxes, not circles.
  const boxes = (strength: number) => {
    for (let i = 0; i < points.length; i++)
      for (let j = i + 1; j < points.length; j++) {
        const [a, b] = [points[i], points[j]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const [ox, oy] = [cell[0] - Math.abs(dx), cell[1] - Math.abs(dy)];
        if (ox <= 0 || oy <= 0) continue;
        if (ox / cell[0] < oy / cell[1]) {
          const push = (Math.sign(dx || 1) * ox * strength) / 2;
          a.x -= push;
          b.x += push;
        } else {
          const push = (Math.sign(dy || 1) * oy * strength) / 2;
          a.y -= push;
          b.y += push;
        }
      }
  };
  // A line that runs under a logo it does not belong to reads as a tie to it.
  const clear = (strength: number) => {
    for (const t of ties) {
      const [a, b] = [at.get(t.from)!, at.get(t.to)!];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const long = dx * dx + dy * dy || 1;
      for (const p of points) {
        if (p === a || p === b) continue;
        const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / long;
        if (along <= 0 || along >= 1) continue;
        const [ex, ey] = [p.x - (a.x + along * dx), p.y - (a.y + along * dy)];
        const gap = Math.hypot(ex, ey) || 1;
        const need = cell[1] * 0.62;
        if (gap >= need) continue;
        const push = ((need - gap) / gap) * strength;
        p.x += ex * push;
        p.y += ey * push;
      }
    }
  };
  const sim = forceSimulation(points)
    .force("tie", forceLink<Point, { source: string; target: string }>(ties.map((t) => ({ source: t.from, target: t.to }))).id((p) => p.key).distance(tie).strength(0.7))
    .force("apart", forceManyBody().strength(-tie * 4.5).distanceMax(tie * 4))
    .force("round", forceCollide(cell[1] / 2))
    .force("x", forceX(W / 2).strength(W > H ? 0.03 : 0.09))
    .force("y", forceY(H / 2).strength(W > H ? 0.07 : 0.02))
    .stop();
  for (let i = 0; i < 600; i++) {
    sim.tick();
    clear(0.15);
    boxes(0.5);
    inside();
  }
  for (let i = 0; i < 300; i++) {
    clear(0.08);
    boxes(0.6);
    inside();
  }
  return at;
}

/** Groups with no tie between them, largest first. */
function groupsOf(nodes: MapNode[], ties: Tie[]): MapNode[][] {
  const group = new Map(nodes.map((n, i) => [n.key, i]));
  for (const t of ties) {
    const [a, b] = [group.get(t.from)!, group.get(t.to)!];
    if (a !== b) for (const [k, g] of group) if (g === b) group.set(k, a);
  }
  return [...Map.groupBy(nodes, (n) => group.get(n.key)!).values()].sort((a, b) => b.length - a.length);
}

/** How hard a placing is to read: lines that cross, run under a name or hardly show, and boxes that overlap. */
function mess(at: Map<string, Point>, ties: Tie[], { cell: [cw, ch], letter }: Size, name: Map<string, string>): number {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const pairs = ties.map((t) => [at.get(t.from)!, at.get(t.to)!]);
  const points = [...at.values()];
  let score = 0;
  pairs.forEach(([a, b], i) => {
    for (const [c, d] of pairs.slice(i + 1)) {
      if (a === c || a === d || b === c || b === d) continue;
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) score += 2;
    }
    const { far, ux, uy, start, end } = ends(a, b, [name.get(a.key)!, name.get(b.key)!], letter);
    score += far / 400;
    if (far - start - end < 24) score += 8;
    for (const p of points) {
      if (p === a || p === b) continue;
      for (let at = start; at < far - end; at += 5)
        if (covered(a.x + ux * at - p.x, a.y + uy * at - p.y, name.get(p.key)!, letter)) {
          score += 4;
          break;
        }
    }
  });
  points.forEach((a, i) => {
    for (const b of points.slice(i + 1)) if (Math.abs(a.x - b.x) < cw - 6 && Math.abs(a.y - b.y) < ch - 6) score += 5;
  });
  return score;
}

/** Both languages show the same placing, so each size is worked out once. */
const done = new Map<string, { at: Map<string, Spot>; height: number }>();

/** Each group is placed on its own and the groups are packed, so no line crosses into another group. */
export function layout(nodes: MapNode[], ties: Tie[], size: Size) {
  const known = done.get(size.id);
  if (known) return known;
  const { width, cell, main } = size;
  const name = new Map(nodes.map((n) => [n.key, n.name]));
  const at = new Map<string, { x: number; y: number }>();
  const taken: { x: number; y: number; w: number; h: number }[] = [];
  let height = 0;
  groupsOf(nodes, ties).forEach((group, n) => {
    const keys = new Set(group.map((g) => g.key));
    const own = ties.filter((t) => keys.has(t.from));
    let placed: Map<string, { x: number; y: number }>;
    if (group.length === 2) {
      placed = new Map([[own[0].from, { x: 0, y: 0 }], [own[0].to, { x: size.pair, y: 0 }]]);
    } else {
      const [w, h] = n === 0 ? main : size.small;
      const tries = Array.from({ length: 120 }, (_, i) => settle(group, own, size, w, h, i * 0.217));
      placed = tries.map((p) => ({ p, m: mess(p, own, size, name) })).reduce((a, b) => (b.m < a.m ? b : a)).p;
    }
    const all = [...placed.values()];
    const [left, top] = [Math.min(...all.map((p) => p.x)) - cell[0] / 2, Math.min(...all.map((p) => p.y)) - cell[1] / 2];
    const [w, h] = [Math.max(...all.map((p) => p.x)) + cell[0] / 2 - left, Math.max(...all.map((p) => p.y)) + cell[1] / 2 - top];
    // The first free spot from the top, then from the left.
    let spot: { x: number; y: number } | undefined;
    for (let y = 0; !spot; y += 4)
      for (let x = 0; x + w <= width + 1 && !spot; x += 2)
        if (taken.every((t) => x >= t.x + t.w || x + w <= t.x || y >= t.y + t.h || y + h <= t.y)) spot = { x, y };
    // Groups need more air between them than the logos inside one.
    taken.push({ ...spot, w: w + size.air, h: h + size.air });
    height = Math.max(height, spot.y + h);
    for (const [key, p] of placed) at.set(key, { x: p.x - left + spot.x, y: p.y - top + spot.y });
  });
  const spare = (width - Math.max(...[...at.values()].map((p) => p.x + cell[0] / 2))) / 2;
  for (const p of at.values()) p.x += spare;
  const result = { at, height: Math.ceil(height) };
  done.set(size.id, result);
  return result;
}

/** The part of a tie that shows between two logos and their names: how much to leave out at each end. */
function ends(a: Spot, b: Spot, names: [string, string], letter: number) {
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [ux, uy] = [(b.x - a.x) / far, (b.y - a.y) / far];
  let [start, end] = [0, 0];
  while (start < far && covered(ux * start, uy * start, names[0], letter)) start++;
  while (end < far && covered(-ux * end, -uy * end, names[1], letter)) end++;
  return { far, ux, uy, start, end };
}

/** A straight line between two logos, as an SVG path. */
export function line(a: Spot, b: Spot, names: [string, string], letter: number): string {
  let { far, ux, uy, start, end } = ends(a, b, names, letter);
  // Keep enough of a short one to show which way it points.
  const short = Math.max(0, 16 - (far - start - end)) / 2;
  start -= short;
  end -= short;
  const r = (v: number) => Math.round(v * 10) / 10;
  return `M${r(a.x + ux * start)} ${r(a.y - LIFT + uy * start)}L${r(b.x - ux * end)} ${r(b.y - LIFT - uy * end)}`;
}
