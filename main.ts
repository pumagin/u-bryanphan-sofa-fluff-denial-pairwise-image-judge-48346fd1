// Sofa Fluff Denial — an original editorial-cartoon scene drawn entirely in code.
// A golden retriever sits proudly in the wreckage of a sofa cushion,
// wearing a wig of stuffing and insisting it arrived that way.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

const OUT = process.argv[2] || "/output/entry.png";
const W = 1024, H = 1024, SS = 2;               // supersample 2x, then box-downsample
const CW = W * SS, CH = H * SS;
const px = new Uint8Array(CW * CH * 3);

type Col = [number, number, number];
const C = (hex: string): Col => [
  parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
];
const INK = C("#3a2418"), CREAM = C("#fff6e3"), PAPER = C("#f7e8c8");
const GOLD = C("#e8a33d"), GOLD_L = C("#f6c15c"), GOLD_D = C("#c97a24"), GOLD_XD = C("#a55d18");
const TEAL = C("#1f7a72"), TEAL_D = C("#14554f"), TEAL_L = C("#2f9a8e");
const RED = C("#d64541"), PINK = C("#f2a49a"), WHITE = C("#fffdf4"), FLUFF = C("#fff8ea");
const FLUFF_SH = C("#e8d9bd"), WOOD = C("#b07a45"), WOOD_D = C("#8a5a30");

function blend(x: number, y: number, col: Col, a: number) {
  if (x < 0 || y < 0 || x >= CW || y >= CH || a <= 0) return;
  const i = (y * CW + x) * 3;
  px[i] = px[i] * (1 - a) + col[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + col[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + col[2] * a;
}
// all drawing coords are in 1024-space; helpers scale by SS
function rect(x: number, y: number, w: number, h: number, col: Col, a = 1) {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) blend(xx, yy, col, a);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, col: Col, rot = 0, a = 1) {
  const R = Math.max(rx, ry) + 2, cs = Math.cos(rot), sn = Math.sin(rot);
  for (let y = Math.floor((cy - R) * SS); y < (cy + R) * SS; y++)
    for (let x = Math.floor((cx - R) * SS); x < (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
      if (u * u + v * v <= 1) blend(x, y, col, a);
    }
}
function circle(cx: number, cy: number, r: number, col: Col, a = 1) { ellipse(cx, cy, r, r, col, 0, a); }
function ring(cx: number, cy: number, rx: number, ry: number, wdt: number, col: Col, rot = 0, a0 = 0, a1 = Math.PI * 2) {
  const steps = Math.max(24, Math.floor((rx + ry) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (a1 - a0) * (i / steps);
    const ex = Math.cos(t) * rx, ey = Math.sin(t) * ry;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    circle(cx + ex * cs - ey * sn, cy + ex * sn + ey * cs, wdt / 2, col);
  }
}
function poly(pts: [number, number][], col: Col, a = 1) {
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (const [x, y] of pts) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  for (let y = Math.floor(mny * SS); y < mxy * SS; y++)
    for (let x = Math.floor(mnx * SS); x < mxx * SS; x++) {
      const X = x / SS, Y = y / SS; let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) blend(x, y, col, a);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, wdt: number, col: Col, a = 1) {
  const len = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(2, Math.ceil(len * SS));
  for (let i = 0; i <= steps; i++) circle(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, wdt / 2, col, a);
}
function curve(pts: [number, number][], wdt: number, col: Col, a = 1) {
  // Catmull-Rom through pts
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let s = 0; s < P.length - 3; s++) {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, t2 = t * t, t3 = t2 * t;
      const f = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
      circle(f(P[s][0], P[s + 1][0], P[s + 2][0], P[s + 3][0]),
             f(P[s][1], P[s + 1][1], P[s + 2][1], P[s + 3][1]), wdt / 2, col, a);
    }
  }
}
function rrect(x: number, y: number, w: number, h: number, r: number, col: Col, a = 1) {
  rect(x + r, y, w - 2 * r, h, col, a); rect(x, y + r, w, h - 2 * r, col, a);
  circle(x + r, y + r, r, col, a); circle(x + w - r, y + r, r, col, a);
  circle(x + r, y + h - r, r, col, a); circle(x + w - r, y + h - r, r, col, a);
}
function rrectOutline(x: number, y: number, w: number, h: number, r: number, wdt: number, col: Col) {
  line(x + r, y, x + w - r, y, wdt, col); line(x + r, y + h, x + w - r, y + h, wdt, col);
  line(x, y + r, x, y + h - r, wdt, col); line(x + w, y + r, x + w, y + h - r, wdt, col);
  ring(x + r, y + r, r, r, wdt, col, 0, Math.PI, Math.PI * 1.5);
  ring(x + w - r, y + r, r, r, wdt, col, 0, Math.PI * 1.5, Math.PI * 2);
  ring(x + w - r, y + h - r, r, r, wdt, col, 0, 0, Math.PI * 0.5);
  ring(x + r, y + h - r, r, r, wdt, col, 0, Math.PI * 0.5, Math.PI);
}
// a cloud of cushion stuffing: outline pass first, then fill, then a few inner curls
function puff(cx: number, cy: number, r: number, seed = 1) {
  const lobes: [number, number, number][] = [];
  let s = seed * 7919;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + rnd() * 0.5;
    lobes.push([cx + Math.cos(t) * r * 0.55, cy + Math.sin(t) * r * 0.38, r * (0.42 + rnd() * 0.22)]);
  }
  lobes.push([cx, cy, r * 0.62]);
  for (const [x, y, rr] of lobes) circle(x, y, rr + 3.2, INK);
  for (const [x, y, rr] of lobes) circle(x, y, rr, FLUFF);
  ellipse(cx, cy + r * 0.42, r * 0.72, r * 0.3, FLUFF_SH, 0, 0.35);
  ring(cx - r * 0.28, cy - r * 0.18, r * 0.2, r * 0.13, 3, FLUFF_SH, 0.4, Math.PI * 0.2, Math.PI * 1.25);
  ring(cx + r * 0.34, cy + r * 0.28, r * 0.15, r * 0.1, 3, FLUFF_SH, -0.3, Math.PI * 1.1, Math.PI * 2.1);
}
function feather(x: number, y: number, len: number, rot: number) {
  ellipse(x, y, len, len * 0.2, INK, rot);
  ellipse(x, y, len - 3, Math.max(2, len * 0.2 - 2.5), WHITE, rot);
  const dx = Math.cos(rot), dy = Math.sin(rot);
  line(x - dx * len * 0.8, y - dy * len * 0.8, x + dx * len * 0.85, y + dy * len * 0.85, 2.5, FLUFF_SH);
}
// tiny stroke font, 4x6 grid, for the speech bubble
const GLYPH: Record<string, string[]> = {
  A: ["0,6 2,0 4,6", "1,4 3,4"], B: ["0,0 0,6", "0,0 3,0 4,1.5 3,3 0,3", "3,3 4,4.5 3,6 0,6"],
  C: ["4,1 2,0 0,2 0,4 2,6 4,5"], D: ["0,0 0,6", "0,0 2.5,0 4,2 4,4 2.5,6 0,6"],
  E: ["4,0 0,0 0,6 4,6", "0,3 3,3"], F: ["4,0 0,0 0,6", "0,3 3,3"],
  G: ["4,1 2,0 0,2 0,4 2,6 4,6 4,3.5 2.5,3.5"], H: ["0,0 0,6", "4,0 4,6", "0,3 4,3"],
  I: ["2,0 2,6", "0.5,0 3.5,0", "0.5,6 3.5,6"], J: ["4,0 4,5 2.5,6 0.5,5"],
  K: ["0,0 0,6", "4,0 0.5,3.2", "1.2,2.6 4,6"], L: ["0,0 0,6 4,6"],
  M: ["0,6 0,0 2,3 4,0 4,6"], N: ["0,6 0,0 4,6 4,0"],
  O: ["2,0 4,1.5 4,4.5 2,6 0,4.5 0,1.5 2,0"], P: ["0,6 0,0 3,0 4,1.5 3,3 0,3"],
  R: ["0,6 0,0 3,0 4,1.5 3,3 0,3", "2,3 4,6"], S: ["4,1 2,0 0,1.5 0,2.8 4,3.6 4,5 2,6 0,5"],
  T: ["0,0 4,0", "2,0 2,6"], U: ["0,0 0,4.5 2,6 4,4.5 4,0"],
  V: ["0,0 2,6 4,0"], W: ["0,0 1,6 2,2.5 3,6 4,0"],
  Y: ["0,0 2,2.8 4,0", "2,2.8 2,6"], ".": ["2,5.6 2,6"], "'": ["2,0 1.6,1.4"],
  "!": ["2,0 2,4.2", "2,5.6 2,6"], "?": ["0.5,1 2,0 3.8,1 3.8,2.4 2,3.6 2,4.4", "2,5.6 2,6"],
  " ": [],
};
function text(str: string, cx: number, y: number, size: number, col: Col, wdt = 4.2) {
  const adv = size * 0.78, total = adv * str.length - size * 0.2;
  let x = cx - total / 2;
  for (const ch of str.toUpperCase()) {
    for (const stroke of GLYPH[ch] || []) {
      const pts = stroke.split(" ").map(p => {
        const [gx, gy] = p.split(",").map(Number);
        return [x + gx * size / 6, y + gy * size / 6] as [number, number];
      });
      for (let i = 0; i + 1 < pts.length; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], wdt, col);
      if (pts.length === 1) circle(pts[0][0], pts[0][1], wdt / 2, col);
    }
    x += adv;
  }
}

/* ---------------- room ---------------- */
rect(0, 0, W, H, PAPER);
// wall stripes, very soft
for (let x = 30; x < W; x += 86) rect(x, 0, 34, 742, C("#f1ddb4"), 0.55);
// skirting + floor
rect(0, 726, W, 20, C("#e3c896"));
rect(0, 746, W, H - 746, WOOD);
for (let i = 0; i < 7; i++) {
  const y = 746 + i * 42;
  line(0, y, W, y, 3, WOOD_D, 0.7);
  for (let x = (i % 2) * 180 + 90; x < W; x += 360) line(x, y, x - 26, y + 42, 3, WOOD_D, 0.5);
}
rect(0, 746, W, 10, INK, 0.18);
// rug
ellipse(512, 892, 452, 128, INK);
ellipse(512, 888, 446, 122, C("#b8433c"));
ellipse(512, 888, 402, 102, C("#d98a4b"));
ellipse(512, 888, 356, 84, C("#f0d9a8"));
for (let i = 0; i < 22; i++) {
  const t = i / 22 * Math.PI * 2;
  circle(512 + Math.cos(t) * 380, 888 + Math.sin(t) * 93, 7, C("#b8433c"));
}

/* crooked picture frame, top-left — the room has clearly suffered */
{
  const cx = 158, cy = 148, rot = -0.14, cs = Math.cos(rot), sn = Math.sin(rot);
  const P = (x: number, y: number): [number, number] => [cx + x * cs - y * sn, cy + x * sn + y * cs];
  poly([P(-92, -74), P(92, -74), P(92, 74), P(-92, 74)], INK);
  poly([P(-80, -62), P(80, -62), P(80, 62), P(-80, 62)], C("#a8d3d8"));
  // little landscape in the frame: sun, hill, house
  const sun = P(42, -32); circle(sun[0], sun[1], 17, C("#f6c15c")); ring(sun[0], sun[1], 17, 17, 4, INK);
  poly([P(-80, 62), P(-80, 18), P(-18, -6), P(34, 22), P(80, 6), P(80, 62)], C("#5d9e6e"));
  poly([P(-52, 34), P(-14, 34), P(-14, 60), P(-52, 60)], CREAM);
  poly([P(-58, 36), P(-33, 14), P(-8, 36)], RED);
  const crack = [P(-80, -62), P(-30, -20), P(-44, 8), P(6, 40)];
  for (let i = 0; i + 1 < crack.length; i++) line(crack[i][0], crack[i][1], crack[i + 1][0], crack[i + 1][1], 3, WHITE, 0.85);
}

/* ---------------- the murdered sofa ---------------- */
// shadow
ellipse(512, 782, 440, 56, INK, 0, 0.20);
// back
rrect(96, 318, 832, 392, 64, INK);
rrect(104, 326, 816, 376, 58, TEAL_D);
rrect(124, 342, 776, 300, 48, TEAL);
// back cushions, left one burst open
rrect(146, 360, 330, 262, 42, TEAL_L);
rrect(548, 360, 330, 262, 42, TEAL_L);
rrectOutline(146, 360, 330, 262, 42, 6, TEAL_D);
rrectOutline(548, 360, 330, 262, 42, 6, TEAL_D);
// tufting buttons on the surviving parts
for (const [x, y] of [[220, 430], [400, 430], [620, 430], [800, 430], [220, 540], [800, 540]] as [number, number][]) {
  circle(x, y, 9, TEAL_D); circle(x - 3, y - 3, 3.5, TEAL_L);
}
// seat cushions
rrect(140, 618, 344, 108, 34, INK); rrect(540, 618, 344, 108, 34, INK);
rrect(148, 626, 328, 92, 30, C("#27857b")); rrect(548, 626, 328, 92, 30, C("#27857b"));
// arms
rrect(66, 486, 128, 268, 52, INK); rrect(830, 486, 128, 268, 52, INK);
rrect(74, 494, 112, 252, 46, TEAL); rrect(838, 494, 112, 252, 46, TEAL);
ellipse(130, 522, 52, 34, TEAL_L); ellipse(894, 522, 52, 34, TEAL_L);
// sofa feet
rect(150, 748, 26, 40, WOOD_D); rect(848, 748, 26, 40, WOOD_D);
// the big tear, upper-left cushion: dark gash with stuffing erupting
poly([[196, 402], [300, 372], [392, 414], [356, 500], [262, 528], [190, 478]], C("#0d3b37"));
poly([[216, 414], [298, 392], [368, 422], [340, 486], [266, 506], [212, 466]], C("#082b28"));
puff(292, 440, 96, 3); puff(210, 486, 58, 5); puff(382, 470, 62, 7);
// torn flap of fabric hanging from the gash
poly([[330, 500], [402, 452], [420, 540], [372, 596], [336, 552]], INK);
poly([[336, 498], [398, 458], [410, 536], [372, 584], [344, 546]], TEAL_L);
line(398, 458, 410, 536, 4, TEAL_D);
// smaller tear, right cushion, with a spring escaping
poly([[700, 470], [790, 442], [838, 500], [786, 566], [706, 548]], C("#0d3b37"));
puff(768, 504, 66, 11);
curve([[790, 500], [826, 472], [800, 446], [842, 424], [818, 398]], 7, C("#9aa3a8"));
curve([[790, 500], [826, 472], [800, 446], [842, 424], [818, 398]], 3, C("#d7dde1"));
// seat cushion split on the right, stuffing spilling over the edge
poly([[640, 640], [820, 632], [856, 684], [700, 712], [632, 684]], C("#0d3b37"));
puff(752, 668, 74, 13); puff(842, 706, 52, 17);

/* ---------------- the suspect ---------------- */
// tail, wagging hard behind him (motion arcs say so)
curve([[668, 812], [826, 806], [912, 720], [900, 618]], 62, INK);
curve([[668, 812], [826, 806], [912, 720], [900, 618]], 50, GOLD);
curve([[720, 796], [848, 766], [902, 694]], 20, GOLD_L);
ring(900, 676, 62, 88, 6, INK, 0, -0.7, 0.7);
ring(900, 676, 92, 120, 6, INK, 0, -0.6, 0.6);
// haunches + body, chest puffed out with pride
ellipse(512, 770, 224, 178, INK);
ellipse(512, 764, 214, 168, GOLD);
ellipse(372, 812, 104, 96, GOLD_D, 0.5);
ellipse(652, 812, 104, 96, GOLD_D, -0.5);
ellipse(512, 668, 176, 196, INK);
ellipse(512, 662, 166, 186, GOLD);
// cream chest bib
ellipse(512, 700, 104, 142, C("#fbe3ae"));
poly([[438, 610], [478, 668], [512, 622], [546, 668], [586, 610], [560, 730], [512, 782], [464, 730]], C("#fbe3ae"));
// raised front paw — the universal gesture of innocence, held well clear of the ear
curve([[408, 680], [300, 660], [238, 584]], 74, INK);
curve([[408, 680], [300, 660], [238, 584]], 60, GOLD);
ellipse(228, 548, 54, 64, INK, -0.3);
ellipse(228, 548, 46, 56, GOLD_L, -0.3);
ellipse(228, 572, 25, 19, PINK, -0.3);                        // main pad
for (const [x, y] of [[190, 520], [220, 502], [254, 512]] as [number, number][]) ellipse(x, y, 11, 15, PINK, -0.3);
// little wave marks beside the paw: "hi. nothing to see here."
ring(228, 548, 78, 88, 6, INK, 0, Math.PI * 0.95, Math.PI * 1.45);
ring(228, 548, 104, 116, 6, INK, 0, Math.PI * 1.0, Math.PI * 1.4);
// planted front leg, paw resting possessively on a pile of evidence
curve([[618, 680], [636, 796], [640, 878]], 76, INK);
curve([[618, 680], [636, 796], [640, 878]], 62, GOLD);
ellipse(646, 896, 58, 34, INK); ellipse(646, 892, 50, 28, GOLD_L);
line(622, 876, 620, 902, 5, GOLD_XD); line(650, 872, 650, 902, 5, GOLD_XD); line(678, 876, 682, 900, 5, GOLD_XD);
// splayed hind paws
ellipse(330, 916, 78, 38, INK, 0.18); ellipse(330, 912, 70, 32, GOLD_L, 0.18);
ellipse(700, 916, 78, 38, INK, -0.18); ellipse(700, 912, 70, 32, GOLD_L, -0.18);
for (const x of [292, 330, 368]) line(x, 892, x - 6, 922, 5, GOLD_XD);
for (const x of [662, 700, 738]) line(x, 892, x + 6, 922, 5, GOLD_XD);
// collar + tag
curve([[400, 548], [512, 596], [624, 548]], 34, INK);
curve([[400, 548], [512, 596], [624, 548]], 24, RED);
circle(512, 600, 24, INK); circle(512, 600, 19, C("#f6c15c"));
text("OK", 512, 588, 20, INK, 3.2);

/* head: chin up, eyes slid sideways, brows at maximum innocence */
ellipse(352, 448, 66, 138, INK, 0.28);                        // ears first
ellipse(672, 448, 66, 138, INK, -0.28);
ellipse(354, 446, 56, 128, GOLD_D, 0.28);
ellipse(670, 446, 56, 128, GOLD_D, -0.28);
curve([[340, 360], [322, 460], [340, 552]], 10, GOLD_XD, 0.7);
curve([[684, 360], [702, 460], [684, 552]], 10, GOLD_XD, 0.7);
ellipse(512, 414, 182, 164, INK);
ellipse(512, 408, 172, 154, GOLD);
ellipse(512, 340, 132, 84, GOLD_L, 0);                        // forehead light
// cheeks
ellipse(392, 486, 44, 30, PINK, 0, 0.55);
ellipse(632, 486, 44, 30, PINK, 0, 0.55);
// muzzle
ellipse(512, 492, 112, 82, INK);
ellipse(512, 488, 104, 74, C("#fbe3ae"));
// nose, with one incriminating bit of fluff stuck to it
rrect(466, 440, 92, 56, 26, C("#2b1a12"));
ellipse(492, 456, 20, 10, C("#6b4a38"), -0.4);
puff(574, 470, 22, 23);
// mouth: a tiny, smug, sideways smirk
curve([[512, 496], [512, 518], [486, 532], [452, 526]], 7, INK);
curve([[512, 518], [544, 534], [580, 522]], 7, INK);
ellipse(528, 548, 26, 15, C("#e97a7a"));                      // tongue tip, unbothered
line(528, 538, 528, 556, 4, C("#c95555"));
// eyes looking up and to HIS left — anywhere but at the cushion
for (const ex of [440, 584]) {
  ellipse(ex, 396, 42, 48, INK);
  ellipse(ex, 394, 36, 42, WHITE);
  circle(ex - 20, 376, 18, C("#2b1a12"));
  circle(ex - 26, 368, 7, WHITE);
  circle(ex - 12, 386, 4, WHITE);
  // upper lid line, half-lowered with dignity
  ring(ex, 394, 38, 44, 7, INK, 0, Math.PI * 1.08, Math.PI * 1.92);
}
// raised innocent brows
curve([[396, 322], [440, 302], [486, 318]], 11, GOLD_XD);
curve([[538, 318], [584, 302], [628, 322]], 11, GOLD_XD);
// forehead worry wrinkles (he is NOT worried, obviously)
curve([[468, 286], [512, 276], [556, 286]], 5, GOLD_D, 0.8);
// the wig of stuffing he does not know he is wearing (kept high so the brows show)
puff(512, 238, 92, 29);
puff(378, 256, 46, 31);
puff(650, 252, 50, 37);
feather(648, 238, 30, -0.7);

/* ---------------- evidence, everywhere ---------------- */
puff(196, 856, 96, 41); puff(830, 862, 102, 43);
puff(512, 940, 84, 47); puff(120, 946, 66, 53); puff(912, 950, 70, 59);
puff(268, 742, 58, 61); puff(770, 756, 54, 67);
puff(132, 668, 42, 71);
// airborne fluff + feathers, still settling
puff(178, 300, 40, 79); puff(862, 330, 36, 83); puff(742, 212, 30, 89);
feather(262, 196, 30, 0.6); feather(700, 150, 24, 0.2);
feather(360, 128, 22, -1.0);
for (const [x, y, r] of [[300, 300, 9], [720, 300, 8], [220, 420, 7], [880, 240, 9],
                        [420, 180, 7], [620, 120, 8], [96, 380, 7], [950, 520, 8]] as [number, number, number][])
  puff(x, y, r + 12, x + y);

/* speech bubble: the official statement */
poly([[676, 216], [628, 312], [736, 224]], INK);
poly([[684, 218], [646, 296], [728, 222]], WHITE);
rrect(588, 44, 408, 188, 52, INK);
rrect(596, 52, 392, 172, 46, WHITE);
text("I WAS LIKE THIS", 792, 86, 30, INK, 4.8);
text("WHEN I GOT HERE.", 792, 144, 30, INK, 4.8);

/* ---------------- downsample + PNG ---------------- */
const out = new Uint8Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
      sum += px[((y * SS + dy) * CW + x * SS + dx) * 3 + c];
    out[(y * W + x) * 3 + c] = Math.round(sum / (SS * SS));
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, data.length);
  const td = new Uint8Array(4 + data.length);
  td.set([...type].map(ch => ch.charCodeAt(0)), 0);
  td.set(data, 4);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(td));
  const res = new Uint8Array(4 + td.length + 4);
  res.set(len, 0); res.set(td, 4); res.set(crc, 4 + td.length);
  return res;
}
const raw = new Uint8Array(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  raw.set(out.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const ihdr = new Uint8Array(13);
const dv = new DataView(ihdr.buffer);
dv.setUint32(0, W); dv.setUint32(4, H);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolor
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, png);
console.log(`wrote ${OUT} ${png.length} bytes ${W}x${H}`);
