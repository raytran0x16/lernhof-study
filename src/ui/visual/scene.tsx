import { type MouseEvent as ReactMouseEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type Step, TONES, type Visual } from '../../deck/schema';
import { type Key, useI18n } from '../../i18n';

// The isometric stage of a lesson in steps (schema v3, the @GenDeck skill's section 4). Things sit
// on a grid, x down-right and y down-left on screen; the whole stage is fitted to the box once, so
// nothing moves between steps; a step shows some of it, marks what matters, and sends packets
// along the links. Every piece is a React element (a deck's text is never read as markup), drawn
// at the box's real size so labels stay 13 px.
// 2026-11-30 (owner): the drawing carries only each thing's name, so nothing piles up; everything
// else (its type, its role, its links, the data passing through, what a packet is) opens in a card
// when the learner taps or right-clicks a thing or a moving packet. No colour legend under it.

const R = 0.6; // half the side of a thing's footprint, in grid units
type Shape = 'box' | 'cyl' | 'laptop' | 'person' | 'stack' | 'rack';
type Kind = { s: Shape; h: number; c: string; g?: string };
const K: Record<string, Kind> = {
  client: { s: 'laptop', h: 0.12, c: '#8b95b8' },
  user: { s: 'person', h: 1.1, c: '#1240e0' },
  attacker: { s: 'person', h: 1.1, c: '#e0322a' },
  server: { s: 'rack', h: 0.84, c: '#5b7cff', g: 'server' },
  gateway: { s: 'box', h: 0.75, c: '#f08a24', g: 'gateway' },
  service: { s: 'box', h: 0.7, c: '#7a5cf0', g: 'service' },
  db: { s: 'cyl', h: 0.72, c: '#9b7fe0' },
  storage: { s: 'cyl', h: 0.55, c: '#4f9bd9' },
  queue: { s: 'box', h: 0.42, c: '#0b9fb0', g: 'queue' },
  cache: { s: 'box', h: 0.45, c: '#e0b416', g: 'cache' },
  key: { s: 'box', h: 0.55, c: '#d4a017', g: 'key' },
  chain: { s: 'stack', h: 0.84, c: '#2f9e6b', g: 'chain' },
  contract: { s: 'box', h: 0.6, c: '#2f6fdb', g: 'contract' },
  wallet: { s: 'box', h: 0.35, c: '#c2410c', g: 'wallet' },
  external: { s: 'box', h: 0.6, c: '#7b8494', g: 'external' },
  doc: { s: 'box', h: 0.14, c: '#b9c3e6', g: 'doc' },
};
// Small marks on a thing's top face, drawn in grid units and laid onto the face by its matrix.
const GLYPH: Record<string, string> = {
  server: 'M-.3 -.2H.3M-.3 0H.3M-.3 .2H.3',
  gateway: 'M-.3 -.12H.24M.1 -.25 .26 -.12 .1 .01M.3 .12H-.24M-.1 -.01-.26 .12-.1 .25',
  service: 'M.22 0A.22 .22 0 1 1-.22 0A.22 .22 0 1 1 .22 0M.06 0A.06 .06 0 1 1-.06 0A.06 .06 0 1 1 .06 0',
  queue: 'M-.2 -.26V.26M0 -.26V.26M.2 -.26V.26',
  cache: 'M.06 -.3-.12 .03H.04L-.06 .3 .14 -.05H-.02Z',
  key: 'M-.06 0A.13 .13 0 1 1-.32 0A.13 .13 0 1 1-.06 0H.3M.18 0V.12M.28 0V.1',
  chain: 'M-.02 0A.16 .16 0 1 1-.34 0A.16 .16 0 1 1-.02 0M.34 0A.16 .16 0 1 1 .02 0A.16 .16 0 1 1 .34 0',
  contract: 'M-.1 -.22-.3 0-.1 .22M.1 -.22 .3 0 .1 .22',
  wallet: 'M-.3 -.18H.3V.18H-.3ZM.12 0H.3',
  external: 'M.26 0A.26 .26 0 1 1-.26 0A.26 .26 0 1 1 .26 0M0 -.26C.14 -.1 .14 .1 0 .26C-.14 .1-.14 -.1 0 -.26M-.26 0H.26',
  doc: 'M-.28 -.16H.2M-.28 0H.28M-.28 .16H.1',
};

// The optional pictogram (entity.icon) replaces the kind's mark on the top face.
const ICON: Record<string, string> = {
  webhook: 'M-.3 0H.08M-.04 -.13 .09 0-.04 .13M.2 -.24V.24',
  mail: 'M-.28 -.18H.28V.18H-.28ZM-.28 -.18 0 .04 .28 -.18',
  sheet: 'M-.26 -.2H.26V.2H-.26ZM-.26 -.06H.26M-.26 .07H.26M-.08 -.2V.2',
  chat: 'M-.26 -.18H.26V.1H-.04L-.16 .22V.1H-.26Z',
  ai: 'M0 -.27 .07 -.07 .27 0 .07 .07 0 .27-.07 .07-.27 0-.07 -.07Z',
  code: 'M-.1 -.22-.3 0-.1 .22M.1 -.22 .3 0 .1 .22',
  http: 'M-.28 -.09H.22M.1 -.21 .22 -.09 .1 .03M.28 .1H-.22M-.1 -.02-.22 .1-.1 .22',
  clock: 'M.25 0A.25 .25 0 1 1-.25 0A.25 .25 0 1 1 .25 0M0 0V-.16M0 0H.13',
  filter: 'M-.27 -.2H.27L.06 .03V.23L-.06 .16V.03Z',
  loop: 'M.22 .06A.22 .22 0 1 1 .1 -.19M.1 -.19 .01 -.28M.1 -.19 .2 -.12',
  merge: 'M-.27 -.2-.02 0H.27M-.27 .2-.02 0M.15 -.12 .27 0 .15 .12',
  wait: 'M-.18 -.23H.18L-.18 .23H.18Z',
  alert: 'M0 -.25 .26 .21H-.26ZM0 -.08V.06M0 .13V.14',
  file: 'M-.18 -.25H.08L.2 -.13V.25H-.18ZM.08 -.25V-.13H.2M-.1 0H.12M-.1 .12H.12',
  globe: 'M.26 0A.26 .26 0 1 1-.26 0A.26 .26 0 1 1 .26 0M0 -.26C.14 -.1 .14 .1 0 .26C-.14 .1-.14 -.1 0 -.26M-.26 0H.26',
  memory: 'M-.17 -.17H.17V.17H-.17ZM-.07 -.17V-.27M.07 -.17V-.27M-.07 .17V.27M.07 .17V.27M-.17 -.07H-.27M-.17 .07H-.27M.17 -.07H.27M.17 .07H.27',
  lock: 'M-.17 -.02H.17V.23H-.17ZM-.1 -.02V-.12A.1 .1 0 0 1 .1 -.12V-.02',
  pin: 'M0 .27V.05M-.17 .05H.17L.1 -.07V-.22H-.1V-.07Z',
  search: 'M.08 -.06A.15 .15 0 1 1-.22 -.06A.15 .15 0 1 1 .08 -.06M.03 .06 .24 .25',
  database: 'M.22 -.16A.22 .08 0 1 1-.22 -.16A.22 .08 0 1 1 .22 -.16M-.22 -.16V.16A.22 .08 0 0 0 .22 .16V-.16M-.22 0A.22 .08 0 0 0 .22 0',
};

export const toneVar = (t: string | undefined) => `var(--t-${t && (TONES as readonly string[]).includes(t) ? t : 'neutral'})`;
const fTop = (c: string) => `color-mix(in srgb, ${c} 30%, var(--face))`;
const fLeft = (c: string) => `color-mix(in srgb, ${c} 66%, var(--face))`;
const fRight = (c: string) => `color-mix(in srgb, ${c} 80%, #000)`;

type P = [number, number];
type Rect = [number, number, number, number];
type Seg = { a: P; b: P; len: number };
type Leg = { segs: Seg[]; tone: string };
type FlowGeom = { legs: Leg[]; off: number };
type Layout = { w: number; h: number; A: number; nodes: ReactNode; flows: FlowGeom[]; rects: Rect[]; view: P };

const pts = (ps: P[]) => ps.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

let ctx: CanvasRenderingContext2D | null = null;
let family = 'system-ui, sans-serif';
function width(text: string, weight: number) {
  if (!ctx) {
    ctx = document.createElement('canvas').getContext('2d');
    family = getComputedStyle(document.body).fontFamily || family;
  }
  if (!ctx) return text.length * 7.4;
  ctx.font = `${weight} 13px ${family}`;
  return ctx.measureText(text).width;
}

type PillOpts = { dot?: string; stroke?: string; fill?: string; mid?: boolean };
const pillSize = (lines: string[], o: PillOpts = {}): [number, number] => [
  Math.max(...lines.map((t, i) => width(t, i ? 400 : 600))) + (o.dot ? 30 : 18),
  lines.length * 17 + 8,
];
function pill(key: string, cx: number, y: number, lines: string[], o: PillOpts = {}): { node: ReactNode; rect: Rect } {
  const [w, h] = pillSize(lines, o);
  const x0 = cx - w / 2;
  const y0 = o.mid ? y - h / 2 : y;
  return {
    rect: [x0, y0, x0 + w, y0 + h],
    node: (
      <g key={key} className="pill">
        <rect x={x0} y={y0} width={w} height={h} rx={7} style={{ fill: o.fill ?? 'var(--surface)', stroke: o.stroke ?? 'var(--line)' }} />
        {o.dot && <circle cx={x0 + 12} cy={y0 + h / 2} r={4.5} style={{ fill: o.dot }} />}
        {lines.map((t, i) => (
          <text key={i} x={x0 + w / 2 + (o.dot ? 6 : 0)} y={y0 + 17.5 + i * 17} textAnchor="middle" className={i ? 'sub' : 'main'}>
            {t}
          </text>
        ))}
      </g>
    ),
  };
}

function box(key: string, cx: number, cy: number, A: number, r: number, h: number, base: number, c: string): ReactNode {
  const hw = 2 * r * A;
  const hh = r * A;
  const y = cy - base * A;
  const hp = h * A;
  const T: P = [cx, y - hh];
  const Rt: P = [cx + hw, y];
  const B: P = [cx, y + hh];
  const L: P = [cx - hw, y];
  const up = (p: P): P => [p[0], p[1] - hp];
  return (
    <g key={key}>
      <polygon points={pts([L, B, up(B), up(L)])} style={{ fill: fLeft(c) }} className="edge" />
      <polygon points={pts([B, Rt, up(Rt), up(B)])} style={{ fill: fRight(c) }} className="edge" />
      <polygon points={pts([up(T), up(Rt), up(B), up(L)])} style={{ fill: fTop(c) }} className="edge" />
    </g>
  );
}

// One thing on the stage, and the height its top reaches (marks sit above it).
function thing(cx: number, cy: number, A: number, c: string, k: Kind, icon?: string): { node: ReactNode; top: number } {
  const hw = 2 * R * A;
  const hh = R * A;
  const parts: ReactNode[] = [
    <polygon
      key="shadow"
      points={pts([
        [cx + 0.3 * A, cy - hh + 0.12 * A],
        [cx + hw + 0.3 * A, cy + 0.12 * A],
        [cx + 0.3 * A, cy + hh + 0.12 * A],
        [cx - hw + 0.3 * A, cy + 0.12 * A],
      ])}
      className="shadow"
    />,
  ];
  let top = cy - k.h * A;
  if (k.s === 'box') parts.push(box('b', cx, cy, A, R, k.h, 0, c));
  else if (k.s === 'stack') {
    parts.push(box('b1', cx, cy, A, 0.58, 0.24, 0, c), box('b2', cx, cy, A, 0.5, 0.24, 0.3, c), box('b3', cx, cy, A, 0.42, 0.24, 0.6, c));
    top = cy - 0.84 * A;
  } else if (k.s === 'rack') {
    // A server: three slabs with a gap between them, like units in a rack.
    parts.push(box('r1', cx, cy, A, R, 0.24, 0, c), box('r2', cx, cy, A, R, 0.24, 0.3, c), box('r3', cx, cy, A, R, 0.24, 0.6, c));
    top = cy - 0.84 * A;
  } else if (k.s === 'cyl') {
    const rx = R * 1.45 * A;
    const ry = rx / 2;
    const hp = k.h * A;
    parts.push(
      <path
        key="body"
        d={`M${cx - rx} ${cy}V${cy - hp}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy - hp}V${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`}
        style={{ fill: fLeft(c) }}
        className="edge"
      />,
      <path
        key="shade"
        d={`M${cx} ${cy + ry}V${cy + ry - hp}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy - hp}V${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}Z`}
        style={{ fill: fRight(c) }}
      />,
      <path key="band" d={`M${cx - rx} ${cy - hp / 2}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy - hp / 2}`} fill="none" className="edge" />,
      <ellipse key="top" cx={cx} cy={cy - hp} rx={rx} ry={ry} style={{ fill: fTop(c) }} className="edge" />,
    );
  } else if (k.s === 'laptop') {
    parts.push(box('base', cx, cy, A, R, k.h, 0, c));
    const b = k.h * A;
    const Lp: P = [cx - 2 * R * A * 0.85, cy - b - R * A * 0.15];
    const Tp: P = [cx - R * A * 0.3, cy - b - R * A * 0.85];
    const sh = 0.78 * A;
    const at = (p: P, q: P, f: number): P => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const a = at(Lp, Tp, 0.1);
    const z = at(Lp, Tp, 0.9);
    parts.push(
      <polygon key="lid" points={pts([Lp, Tp, [Tp[0], Tp[1] - sh], [Lp[0], Lp[1] - sh]])} className="lid edge" />,
      <polygon
        key="screen"
        points={pts([
          [a[0], a[1] - 0.1 * A],
          [z[0], z[1] - 0.1 * A],
          [z[0], z[1] - sh + 0.1 * A],
          [a[0], a[1] - sh + 0.1 * A],
        ])}
        className="lcd"
      />,
    );
    top = Lp[1] - sh;
  } else {
    const bw = 0.34 * A;
    const bh = 0.72 * A;
    parts.push(
      <path
        key="body"
        d={`M${cx - bw} ${cy}V${cy - bh + bw}Q${cx - bw} ${cy - bh} ${cx} ${cy - bh}Q${cx + bw} ${cy - bh} ${cx + bw} ${cy - bh + bw}V${cy}Q${cx} ${cy + 0.16 * A} ${cx - bw} ${cy}Z`}
        style={{ fill: fLeft(c) }}
        className="edge"
      />,
      <circle key="head" cx={cx} cy={cy - bh - 0.24 * A} r={0.21 * A} style={{ fill: fTop(c) }} className="edge" />,
    );
    top = cy - bh - 0.45 * A;
  }
  const mark = (icon && ICON[icon]) || (k.g && GLYPH[k.g]);
  if (mark && k.s !== 'laptop' && k.s !== 'person') {
    const y = k.s === 'stack' || k.s === 'rack' ? cy - 0.84 * A : cy - k.h * A;
    parts.push(
      <path
        key="glyph"
        d={mark}
        transform={`matrix(${A},${A / 2},${-A},${A / 2},${cx},${y})`}
        fill="none"
        style={{ stroke: fRight(c) }}
        strokeWidth={icon ? 2 : 1.7}
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeLinejoin="round"
      />,
    );
  }
  return { node: <>{parts}</>, top };
}

// What the learner tapped: a thing on the stage, or one of the step's moving packets.
export type Pick = { type: 'entity'; id: string } | { type: 'flow'; index: number };
type PickHandler = (p: Pick, e: ReactMouseEvent) => void;

// The whole drawing for one step, fitted to a box of W × H (wider and scrolling when too narrow).
export function layout(v: Visual, step: Step, W: number, H: number, enter: Set<string>, onPick?: PickHandler): Layout {
  const sc = step.scene;
  const show = new Set(sc.show);
  const focus = new Set(sc.focus ?? []);
  const alert = new Set(sc.alert ?? []);
  const E = new Map(v.entities.map((e) => [e.id, e]));
  const G = R * 1.45; // room for the rings drawn around a thing in focus
  let mnx = Infinity;
  let mxx = -Infinity;
  let mny = Infinity;
  let mxy = -Infinity;
  for (const e of v.entities)
    for (const [dx, dy] of [
      [-G, -G],
      [G, -G],
      [G, G],
      [-G, G],
    ]) {
      const px = e.x + dx - (e.y + dy);
      const py = (e.x + dx + e.y + dy) / 2;
      mnx = Math.min(mnx, px);
      mxx = Math.max(mxx, px);
      mny = Math.min(mny, py);
      mxy = Math.max(mxy, py);
    }
  const sx = Math.max(mxx - mnx, 1);
  const sy = Math.max(mxy - mny, 0.5);
  const top = 56;
  const bot = 40;
  const side = W < 520 ? 44 : 56; // room for a name beside a thing at the edge
  const hm = 1.15;
  let A = Math.min((W - 2 * side) / sx, (H - top - bot) / (sy + hm), 78);
  let w = W;
  const minA = W < 520 ? 22 : 26;
  if (A < minA) {
    A = minA;
    w = Math.ceil(sx * A + 2 * side);
  }
  const h = Math.max(H, Math.ceil(top + bot + (sy + hm) * A));
  const ox = (w - sx * A) / 2 - mnx * A;
  const oy = top + hm * A + (h - top - bot - (sy + hm) * A) / 2 - mny * A;
  const P = (x: number, y: number): P => [ox + (x - y) * A, oy + ((x + y) * A) / 2];

  const xs = v.entities.map((e) => e.x);
  const ys = v.entities.map((e) => e.y);
  const [x0, x1, y0, y1] = [Math.floor(Math.min(...xs)) - 1, Math.ceil(Math.max(...xs)) + 1, Math.floor(Math.min(...ys)) - 1, Math.ceil(Math.max(...ys)) + 1];
  const lattice: ReactNode[] = [];
  for (let i = x0; i <= x1; i++) {
    const [a, b] = [P(i, y0), P(i, y1)];
    lattice.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }
  for (let j = y0; j <= y1; j++) {
    const [a, b] = [P(x0, j), P(x1, j)];
    lattice.push(<line key={`y${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }

  // Where a line between two things leaves the first one's footprint.
  const edgeOf = (a: { x: number; y: number }, b: { x: number; y: number }, pad: number) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    return P(a.x + (dx / l) * pad, a.y + (dy / l) * pad);
  };

  const rects: Rect[] = [];
  const overlap = (r: Rect) =>
    rects.reduce((s, q) => s + Math.max(0, Math.min(r[2], q[2]) - Math.max(r[0], q[0])) * Math.max(0, Math.min(r[3], q[3]) - Math.max(r[1], q[1])), 0);
  const free = (r: Rect) =>
    r[0] >= 2 && r[1] >= 2 && r[2] <= w - 2 && r[3] <= h - 2 && !rects.some((q) => r[0] < q[2] + 4 && r[2] > q[0] - 4 && r[1] < q[3] + 4 && r[3] > q[1] - 4);
  // How much of a rectangle falls outside the drawing (counted heavier than covering a label).
  const outside = (r: Rect) =>
    (r[2] - r[0]) * (r[3] - r[1]) - Math.max(0, Math.min(r[2], w - 2) - Math.max(r[0], 2)) * Math.max(0, Math.min(r[3], h - 2) - Math.max(r[1], 2));
  const cost = (r: Rect) => overlap(r) + 4 * outside(r);
  // A point moved just enough for a w×h box around it to stay inside the drawing.
  const inside = (p: P, pw: number, ph: number): P => [
    Math.min(Math.max(p[0], 2 + pw / 2), Math.max(2 + pw / 2, w - 2 - pw / 2)),
    Math.min(Math.max(p[1], 2 + ph / 2), Math.max(2 + ph / 2, h - 2 - ph / 2)),
  ];
  const rectAt = (p: P, pw: number, ph: number): Rect => [p[0] - pw / 2, p[1] - ph / 2, p[0] + pw / 2, p[1] + ph / 2];

  // Lines only: what a link is called is told in the card of the things it joins.
  const links: ReactNode[] = [];
  for (const l of v.links ?? []) {
    if (!show.has(l.id)) continue;
    const a = E.get(l.from);
    const b = E.get(l.to);
    if (!a || !b) continue;
    const p1 = edgeOf(a, b, R * 1.1);
    const p2 = edgeOf(b, a, R * 1.1);
    const al = alert.has(l.id);
    const col = al ? 'var(--t-danger)' : 'var(--muted)';
    links.push(
      <g key={l.id}>
        <line
          x1={p1[0]}
          y1={p1[1]}
          x2={p2[0]}
          y2={p2[1]}
          style={{ stroke: col }}
          strokeWidth={al ? 2.4 : 1.6}
          strokeDasharray={l.style === 'dashed' ? '6 5' : undefined}
          strokeLinecap="round"
        />
        <circle cx={p1[0]} cy={p1[1]} r={2.6} style={{ fill: col }} />
        <circle cx={p2[0]} cy={p2[1]} r={2.6} style={{ fill: col }} />
      </g>,
    );
  }

  const pickProps = (p: Pick) =>
    onPick
      ? {
          onClick: (e: ReactMouseEvent) => onPick(p, e),
          onContextMenu: (e: ReactMouseEvent) => {
            e.preventDefault();
            onPick(p, e);
          },
        }
      : {};

  // Every thing first (its body and footprint), so the names can be placed around all of them.
  const rings: ReactNode[] = [];
  const things: ReactNode[] = [];
  const tops = new Map<string, P>();
  const shown = v.entities.filter((e) => show.has(e.id)).sort((a, b) => a.x + a.y - (b.x + b.y)); // back to front
  const colour = new Map<string, string>();
  for (const e of shown) {
    const k = K[e.kind] ?? K.external;
    const [cx, cy] = P(e.x, e.y);
    const c = alert.has(e.id) ? 'var(--t-danger)' : e.tone ? toneVar(e.tone) : k.c;
    colour.set(e.id, c);
    if (focus.has(e.id) || alert.has(e.id)) {
      const hw = 2 * R * A * 1.45;
      const hh = R * A * 1.45;
      const col = alert.has(e.id) ? 'var(--t-danger)' : 'var(--accent)';
      rings.push(
        <polygon
          key={e.id}
          className={alert.has(e.id) ? 'ring alert' : 'ring'}
          points={pts([
            [cx, cy - hh],
            [cx + hw, cy],
            [cx, cy + hh],
            [cx - hw, cy],
          ])}
          style={{ fill: `color-mix(in srgb, ${col} 10%, transparent)`, stroke: col }}
        />,
      );
    }
    const t = thing(cx, cy, A, c, k, e.icon);
    tops.set(e.id, [cx, t.top]);
    const hit = (
      <polygon
        className="hit"
        points={pts([
          [cx, cy - R * A * 1.2],
          [cx + 2 * R * A * 1.2, cy],
          [cx, cy + R * A * 1.2],
          [cx - 2 * R * A * 1.2, cy],
        ])}
      />
    );
    things.push(
      <g key={e.id} className={`thing pick${enter.has(e.id) ? ' enter' : ''}`} {...pickProps({ type: 'entity', id: e.id })}>
        {t.node}
        {hit}
        <rect className="hit" x={cx - 2 * R * A} y={t.top} width={4 * R * A} height={cy - t.top} />
      </g>,
    );
    rects.push([cx - 2 * R * A, t.top, cx + 2 * R * A, cy + R * A]);
  }

  // One line per thing: its name, under it where that is free, else beside or above it.
  const labels: ReactNode[] = [];
  for (const e of [...shown].sort((a, b) => b.x + b.y - (a.x + a.y))) {
    const [cx, cy] = P(e.x, e.y);
    const ty = tops.get(e.id)![1];
    const o: PillOpts = { dot: colour.get(e.id), mid: true };
    const [pw, ph] = pillSize([e.label], o);
    const hw = 2 * R * A;
    const spots: P[] = [
      [cx, cy + R * A + 6 + ph / 2],
      [cx + hw + pw / 2 + 4, cy],
      [cx - hw - pw / 2 - 4, cy],
      [cx, ty - 8 - ph / 2],
      [cx + hw * 0.6 + pw / 2, cy + R * A + ph / 2],
      [cx - hw * 0.6 - pw / 2, cy + R * A + ph / 2],
    ];
    const spot = spots.find((p) => free(rectAt(p, pw, ph))) ?? inside([...spots].sort((a, b) => cost(rectAt(a, pw, ph)) - cost(rectAt(b, pw, ph)))[0], pw, ph);
    const lb = pill(e.id, spot[0], spot[1], [e.label], o);
    rects.push(lb.rect);
    labels.push(
      <g key={e.id} className="pick" {...pickProps({ type: 'entity', id: e.id })}>
        {lb.node}
      </g>,
    );
  }

  // A mark (what is observed in this step) sits above its thing, else beside it.
  const stack = new Map<string, number>();
  const marks = (sc.marks ?? []).flatMap((m, i) => {
    const at = tops.get(m.on);
    if (!at) return [];
    const n = (stack.get(m.on) ?? 0) + 1;
    stack.set(m.on, n);
    const col = toneVar(m.tone);
    const o: PillOpts = { dot: col, stroke: col, fill: `color-mix(in srgb, ${col} 12%, var(--surface))`, mid: true };
    const [pw, ph] = pillSize([m.text], o);
    const hw = 2 * R * A;
    const [cx, ty] = at;
    const above = ty - 10 - ph / 2 - (n - 1) * 30;
    const spots: P[] = [
      [cx, above],
      inside([cx, above], pw, ph), // above, pushed back inside the drawing near its edge
      [cx + hw + pw / 2 + 4, ty + ph / 2],
      [cx - hw - pw / 2 - 4, ty + ph / 2],
      [cx, above - 30],
      inside([cx, above - 30], pw, ph),
    ];
    const spot = spots.find((p) => free(rectAt(p, pw, ph))) ?? inside([...spots].sort((a, b) => cost(rectAt(a, pw, ph)) - cost(rectAt(b, pw, ph)))[0], pw, ph);
    const q = pill(`m-${i}`, spot[0], spot[1], [m.text], o);
    rects.push(q.rect);
    return [
      <g key={`m-${i}`} className="pick" {...pickProps({ type: 'entity', id: m.on })}>
        {q.node}
      </g>,
    ];
  });

  // Packets run between the edges of the things they pass, out and (when there is a reply) back.
  const flows: FlowGeom[] = (sc.flows ?? []).map((f, i) => {
    const path = f.path.map((id) => E.get(id)).filter((e): e is NonNullable<typeof e> => Boolean(e));
    const segs: Seg[] = [];
    for (let k = 1; k < path.length; k++) {
      const a = edgeOf(path[k - 1], path[k], R * 0.95);
      const b = edgeOf(path[k], path[k - 1], R * 0.95);
      segs.push({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
    }
    const legs: Leg[] = [{ segs, tone: f.tone }];
    if (f.reply) legs.push({ segs: [...segs].reverse().map((s) => ({ a: s.b, b: s.a, len: s.len })), tone: f.reply });
    return { legs, off: i * 0.5 };
  });

  // The middle of what this step is about (its focus, else everything shown), to scroll to.
  const about = shown.filter((e) => focus.has(e.id) || alert.has(e.id));
  const pts0 = (about.length ? about : shown).map((e) => P(e.x, e.y));
  const view: P = pts0.length
    ? [(Math.min(...pts0.map((p) => p[0])) + Math.max(...pts0.map((p) => p[0]))) / 2, (Math.min(...pts0.map((p) => p[1])) + Math.max(...pts0.map((p) => p[1]))) / 2]
    : [w / 2, h / 2];

  return {
    w,
    h,
    A,
    flows,
    rects,
    view,
    nodes: (
      <>
        <g className="lattice">{lattice}</g>
        <g>{links}</g>
        <g>{rings}</g>
        <g>{things}</g>
        <g>{labels}</g>
        <g>{marks}</g>
      </>
    ),
  };
}

const DWELL = 0.18; // seconds a packet spends inside a thing between two links
const GAP = 0.35; // between going out and coming back
const legTime = (leg: Leg, speed: number) => leg.segs.reduce((s, x) => s + x.len / speed, 0) + DWELL * Math.max(0, leg.segs.length - 1);
function legAt(leg: Leg, t: number, speed: number): P | null {
  for (let k = 0; k < leg.segs.length; k++) {
    const s = leg.segs[k];
    const d = s.len / speed;
    if (t < d) {
      const f = t / d;
      return [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f];
    }
    t -= d;
    if (k < leg.segs.length - 1) {
      if (t < DWELL) return null;
      t -= DWELL;
    }
  }
  return null;
}

type Panel = NonNullable<Step['scene']['panel']>;

// A panel line written as "Label: value" is shown as a labelled row; any other line is code.
const KV = /^([A-Za-zÀ-ỹĐđ][A-Za-zÀ-ỹĐđ0-9 ./()&+-]{0,22}):\s+(\S.*)$/;
function PanelBody({ panel }: { panel: Panel }) {
  const rows = panel.lines.map((l) => KV.exec(l));
  const code = rows.every((r) => !r);
  return (
    <>
      <h4>{panel.title}</h4>
      <div className={code ? 'plines code' : 'plines'}>
        {panel.lines.map((l, i) => {
          const r = rows[i];
          const hi = i === panel.highlight ? ' hi' : '';
          return r ? (
            <div key={i} className={`pl kv${hi}`}>
              <span className="k">{r[1]}</span>
              <code>{r[2]}</code>
            </div>
          ) : (
            <div key={i} className={`pl${hi}`}>
              {code && <span className="n">{i + 1}</span>}
              <code>{l}</code>
            </div>
          );
        })}
      </div>
    </>
  );
}

// The card a tapped thing or packet opens: what it is, its role, and what happens to it now.
function PickCard({ visual: v, step, pick, onClose }: { visual: Visual; step: Step; pick: Pick; onClose: () => void }) {
  const { t } = useI18n();
  const sc = step.scene;
  const show = new Set(sc.show);
  const E = new Map(v.entities.map((e) => [e.id, e]));
  const name = (id: string) => E.get(id)?.label ?? id;
  const toneName = (tone: string) => v.legend?.find((g) => g.tone === tone)?.label ?? t(`tone.${tone}` as Key);
  const head = (dot: string, title: string, sub?: string) => (
    <div className="pc-head">
      <i style={{ background: dot }} />
      <div>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </div>
      <button type="button" className="pc-x" aria-label={t('common.close')} onClick={onClose}>
        ×
      </button>
    </div>
  );

  if (pick.type === 'flow') {
    const f = sc.flows?.[pick.index];
    if (!f) return null;
    return (
      <>
        {head(toneVar(f.tone), f.label ?? t('flow.title'), t('flow.title'))}
        <dl className="pc-dl">
          <dt>{t('flow.kind')}</dt>
          <dd>
            <span className="pc-tone" style={{ background: toneVar(f.tone) }} />
            {toneName(f.tone)}
          </dd>
          <dt>{t('flow.path')}</dt>
          <dd>{f.path.map(name).join(' → ')}</dd>
          {f.reply && (
            <>
              <dt>{t('flow.reply')}</dt>
              <dd>
                <span className="pc-tone" style={{ background: toneVar(f.reply) }} />
                {toneName(f.reply)}: {[...f.path].reverse().map(name).join(' → ')}
              </dd>
            </>
          )}
          {f.about && (
            <>
              <dt>{t('flow.about')}</dt>
              <dd>{f.about}</dd>
            </>
          )}
        </dl>
      </>
    );
  }

  const e = E.get(pick.id);
  if (!e) return null;
  const k = K[e.kind] ?? K.external;
  const links = (v.links ?? []).filter((l) => show.has(l.id) && (l.from === e.id || l.to === e.id));
  const flows = (sc.flows ?? []).filter((f) => f.path.includes(e.id));
  const marks = (sc.marks ?? []).filter((m) => m.on === e.id);
  const focus = sc.focus?.includes(e.id);
  const alert = sc.alert?.includes(e.id);
  const now = focus || alert || marks.length > 0 || flows.length > 0;
  return (
    <>
      {head(e.tone ? toneVar(e.tone) : k.c, e.label, e.sub)}
      <dl className="pc-dl">
        <dt>{t('obj.type')}</dt>
        <dd>{t(`kind.${e.kind}` as Key)}</dd>
        {e.about && (
          <>
            <dt>{t('obj.role')}</dt>
            <dd>{e.about}</dd>
          </>
        )}
        <dt>{t('obj.now')}</dt>
        <dd>
          {!now && <span className="muted">{t('obj.idle')}</span>}
          {(focus || alert) && (
            <span className={`pc-chip${alert ? ' bad' : ''}`}>{alert ? t('obj.alert') : t('obj.focus')}</span>
          )}
          {marks.map((m, i) => (
            <span key={i} className="pc-chip" style={{ borderColor: toneVar(m.tone), color: toneVar(m.tone) }}>
              {m.text}
            </span>
          ))}
        </dd>
        {links.length > 0 && (
          <>
            <dt>{t('obj.links')}</dt>
            <dd>
              <ul className="pc-list">
                {links.map((l) => {
                  const other = l.from === e.id ? l.to : l.from;
                  const lab = sc.labels?.[l.id] ?? l.label;
                  return (
                    <li key={l.id}>
                      {l.from === e.id ? '→' : '←'} {name(other)}
                      {lab && <code>{lab}</code>}
                      {l.style === 'dashed' && <small> ({t('obj.indirect')})</small>}
                    </li>
                  );
                })}
              </ul>
            </dd>
          </>
        )}
        {flows.length > 0 && (
          <>
            <dt>{t('obj.carries')}</dt>
            <dd>
              <ul className="pc-list">
                {flows.map((f, i) => (
                  <li key={i}>
                    <span className="pc-tone" style={{ background: toneVar(f.tone) }} />
                    {f.label ?? toneName(f.tone)} <small>({f.path.map(name).join(' → ')})</small>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
    </>
  );
}

export function Scene(props: { visual: Visual; step: Step; enter: Set<string>; label: string; panel?: Panel }) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [spot, setSpot] = useState<{ x: number; y: number } | 'below' | null>(null);
  const [pick, setPick] = useState<{ p: Pick; x: number; y: number } | null>(null);
  const [cardAt, setCardAt] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => setPick(null), [props.step]);
  useEffect(() => {
    if (!pick) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPick(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pick]);

  const onPick: PickHandler = (p, e) => {
    e.stopPropagation();
    const r = root.current?.getBoundingClientRect();
    setPick({ p, x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) });
  };

  const geo = useMemo(
    () => (size[0] > 0 ? layout(props.visual, props.step, size[0], size[1], props.enter, onPick) : null),
    [props.visual, props.step, props.enter, size],
  );

  // When the drawing is wider than the box (a phone), keep this step's subject in view.
  useEffect(() => {
    const el = box.current;
    if (!el || !geo || geo.w <= el.clientWidth + 1) return;
    el.scrollTo({ left: Math.max(0, geo.view[0] - el.clientWidth / 2), top: Math.max(0, geo.view[1] - el.clientHeight / 2), behavior: 'smooth' });
  }, [geo]);

  // The card opens beside the point tapped, kept inside the drawing; on a phone, across its foot.
  useLayoutEffect(() => {
    const el = cardRef.current;
    const r = root.current;
    if (!pick || !el || !r) return setCardAt(null);
    const W = r.clientWidth;
    const H = box.current?.clientHeight ?? r.clientHeight;
    const cw = el.offsetWidth;
    const ch = el.offsetHeight;
    const left = Math.min(Math.max(8, pick.x - cw / 2), Math.max(8, W - cw - 8));
    const below = pick.y + 16;
    const top = below + ch <= H - 8 ? below : Math.max(8, pick.y - ch - 16);
    setCardAt({ left, top });
  }, [pick]);

  // The step's text panel goes in a corner of the drawing that holds nothing, or under it.
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el || !geo) return setSpot(null);
    const [W, H] = size;
    if (geo.w > W + 1 || geo.h > H + 1 || W < 600) return setSpot('below');
    const pw = el.offsetWidth;
    const ph = el.offsetHeight;
    const m = 12;
    const hit = (x: number, y: number) => geo.rects.some((r) => x < r[2] + 6 && x + pw > r[0] - 6 && y < r[3] + 6 && y + ph > r[1] - 6);
    const c = [
      [W - pw - m, H - ph - m],
      [m, H - ph - m],
      [W - pw - m, m],
      [m, m],
    ].find(([x, y]) => !hit(x, y));
    setSpot(c ? { x: c[0], y: c[1] } : 'below');
  }, [geo, size, props.panel]);

  // Packets: moved every frame by hand (the only thing that changes 60 times a second).
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (!geo) return;
    const speed = geo.A * 4.2;
    const place = (i: number, p: P | null, tone: string) => {
      for (const el of [dots.current[2 * i], dots.current[2 * i + 1]]) {
        if (!el) continue;
        if (!p) {
          el.setAttribute('visibility', 'hidden');
          continue;
        }
        el.setAttribute('visibility', 'visible');
        el.setAttribute('cx', p[0].toFixed(1));
        el.setAttribute('cy', p[1].toFixed(1));
        el.style.fill = toneVar(tone);
      }
    };
    if (reduce) {
      geo.flows.forEach((f, i) => {
        const s = f.legs[0].segs[0];
        place(i, s ? [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2] : null, f.legs[0].tone);
      });
      return;
    }
    let t = 0;
    let last = 0;
    let raf = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      geo.flows.forEach((f, i) => {
        const times = f.legs.map((l) => legTime(l, speed));
        const cycle = times.reduce((a, b) => a + b, 0) + GAP * (times.length - 1) + 1.1;
        let tt = t - f.off;
        if (tt < 0) return place(i, null, f.legs[0].tone);
        tt %= cycle;
        for (let k = 0; k < f.legs.length; k++) {
          if (tt < times[k]) return place(i, legAt(f.legs[k], tt, speed), f.legs[k].tone);
          tt -= times[k] + GAP;
        }
        place(i, null, f.legs[0].tone);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [geo, reduce]);

  const panel = props.panel;
  return (
    <div className="scene" ref={root}>
      <div className="fig" ref={box} onClick={() => setPick(null)}>
        {geo && (
          <svg width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} role="img" aria-label={props.label}>
            {geo.nodes}
            <g>
              {geo.flows.map((_, i) => {
                const fp = {
                  onClick: (e: ReactMouseEvent) => onPick({ type: 'flow', index: i }, e),
                  onContextMenu: (e: ReactMouseEvent) => {
                    e.preventDefault();
                    onPick({ type: 'flow', index: i }, e);
                  },
                };
                return [
                  <circle key={`h${i}`} ref={(el) => void (dots.current[2 * i] = el)} r={14} className="packet-hit" visibility="hidden" {...fp} />,
                  <circle key={`d${i}`} ref={(el) => void (dots.current[2 * i + 1] = el)} r={6} className="packet" visibility="hidden" {...fp} />,
                ];
              })}
            </g>
          </svg>
        )}
      </div>
      <p className="tap-hint">{t('lesson.tapHint')}</p>
      {panel && (
        // Measured as it would float, in an invisible copy, then shown floating or under the drawing.
        <div ref={panelRef} className="panel probe" aria-hidden>
          <PanelBody panel={panel} />
        </div>
      )}
      {panel && (
        <div
          className={`panel${spot === 'below' ? ' below' : ''}`}
          style={spot && spot !== 'below' ? { left: spot.x, top: spot.y } : spot === null ? { visibility: 'hidden' } : undefined}
        >
          <PanelBody panel={panel} />
        </div>
      )}
      {pick && (
        <div
          ref={cardRef}
          className="pick-card"
          role="dialog"
          aria-label={t('obj.type')}
          style={cardAt ? { left: cardAt.left, top: cardAt.top } : { visibility: 'hidden', left: 0, top: 0 }}
        >
          <PickCard visual={props.visual} step={props.step} pick={pick.p} onClose={() => setPick(null)} />
        </div>
      )}
    </div>
  );
}
