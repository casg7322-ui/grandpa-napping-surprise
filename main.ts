// Tiptoeing Past Grandpa's Recliner — Balloons Up, Voices Down
// One deterministic 1024x1024 illustration, drawn from scratch with a tiny
// supersampling rasteriser (no dependencies, no fonts, no image assets).
// The joke in one glance: a calm sleeper dead-centre in his big armchair,
// his whole family frozen mid-surprise around him — cake lit, balloons up,
// mouths open, fingers to lips, nobody daring to make the noise.

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

type Col = [number, number, number];
const SS = 2;                 // supersample factor
const S = 1024;               // output size
const W = S * SS;
const buf = new Uint8Array(W * W * 3);

const hex = (h: string): Col => [
  parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16),
];
// palette — warm room, rust chair, teal/mustard/coral party accents
const INK = hex("#40261c"), WALL1 = hex("#f7dcba"), WALL2 = hex("#eec493");
const FLOOR = hex("#9a5a36"), FLOOR2 = hex("#7e4527"), RUG = hex("#2e7d78"), RUG2 = hex("#25665f");
const CHAIR = hex("#b44a32"), CHAIR_D = hex("#8f3524"), CHAIR_L = hex("#cb6247");
const SKIN1 = hex("#f2b98a"), SKIN2 = hex("#c97e52"), SKIN3 = hex("#8a5636"), SKIN4 = hex("#ffd9ae");
const WHITE = hex("#fff7ea"), CREAM = hex("#ffedcb"), GREY = hex("#e8e2d6");
const TEAL = hex("#1f7a72"), NAVY = hex("#2c4a73"), CORAL = hex("#e4573d"), MUSTARD = hex("#f0a832");
const PINK = hex("#ef7fa8"), PURPLE = hex("#7b4b9e"), GREEN = hex("#4d9e57"), BLUE = hex("#3d7fc4");
const RED = hex("#d63a2f"), GOLD = hex("#f6c453"), BROWN = hex("#5d3a24"), BLACK = hex("#2b1a12");

function px(x: number, y: number, c: Col) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
// iterate a shape's bounding box in output coordinates
function scan(x0: number, y0: number, x1: number, y1: number,
              inside: (x: number, y: number) => boolean, c: Col) {
  const ax = Math.max(0, Math.floor(x0 * SS)), bx = Math.min(W - 1, Math.ceil(x1 * SS));
  const ay = Math.max(0, Math.floor(y0 * SS)), by = Math.min(W - 1, Math.ceil(y1 * SS));
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++)
    if (inside((x + 0.5) / SS, (y + 0.5) / SS)) px(x, y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: Col, rot = 0) {
  const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + 2;
  scan(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
    return u * u + v * v <= 1;
  }, c);
}
const circle = (cx: number, cy: number, r: number, c: Col) => ellipse(cx, cy, r, r, c);
function ring(cx: number, cy: number, rx: number, ry: number, w: number, c: Col, rot = 0) {
  const cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + w;
  scan(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
    const d = Math.sqrt(u * u + v * v);
    return Math.abs(d - 1) * Math.min(rx, ry) <= w / 2;
  }, c);
}
function rrect(x: number, y: number, w: number, h: number, r: number, c: Col) {
  scan(x - 1, y - 1, x + w + 1, y + h + 1, (pxx, pyy) => {
    const qx = Math.max(x + r - pxx, pxx - (x + w - r), 0);
    const qy = Math.max(y + r - pyy, pyy - (y + h - r), 0);
    return qx * qx + qy * qy <= r * r && pxx >= x && pxx <= x + w && pyy >= y && pyy <= y + h;
  }, c);
}
function poly(pts: [number, number][], c: Col) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  scan(x0, y0, x1, y1, (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, c);
}
function line(x1: number, y1: number, x2: number, y2: number, w: number, c: Col) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  scan(Math.min(x1, x2) - w, Math.min(y1, y2) - w, Math.max(x1, x2) + w, Math.max(y1, y2) + w, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
    const ex = x1 + t * dx - x, ey = y1 + t * dy - y;
    return ex * ex + ey * ey <= (w / 2) * (w / 2);
  }, c);
}
function path(pts: [number, number][], w: number, c: Col) {
  for (let i = 1; i < pts.length; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, c);
}
function arc(cx: number, cy: number, r: number, a1: number, a2: number, w: number, c: Col, ry?: number) {
  const pts: [number, number][] = [];
  const n = Math.max(8, Math.floor(Math.abs(a2 - a1) * r / 4));
  for (let i = 0; i <= n; i++) {
    const a = a1 + (a2 - a1) * i / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * (ry ?? r)]);
  }
  path(pts, w, c);
}
function bez(p0: [number, number], p1: [number, number], p2: [number, number], w: number, c: Col) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
              u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  path(pts, w, c);
}
// deterministic pseudo-random for confetti
let seed = 20261226;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// ---------- room ----------
for (let y = 0; y < W; y++) {
  const t = y / W;
  const c: Col = t < 0.74
    ? [WALL1[0] + (WALL2[0] - WALL1[0]) * t / 0.74, WALL1[1] + (WALL2[1] - WALL1[1]) * t / 0.74, WALL1[2] + (WALL2[2] - WALL1[2]) * t / 0.74]
    : FLOOR;
  for (let x = 0; x < W; x++) px(x, y, c);
}
// soft halo behind the chair so the sleeper is the focal point
circle(512, 478, 342, hex("#fbe8c4"));
circle(512, 478, 342 - 26, hex("#fdf0d2"));
// floor planks + skirting
for (let i = 0; i < 7; i++) line(0, 792 + i * 38, 1024, 792 + i * 38, 3, FLOOR2);
for (let i = 0; i < 9; i++) line(i * 128 + (i % 2) * 40, 758, i * 128 - 60 + (i % 2) * 40, 1024, 3, FLOOR2);
rrect(0, 744, 1024, 16, 0, hex("#d9a86f"));
// rug with rings
ellipse(512, 916, 452, 104, RUG2);
ellipse(512, 912, 436, 96, RUG);
ellipse(512, 912, 356, 72, hex("#35938b"));
ellipse(512, 912, 268, 50, RUG);
for (let i = 0; i < 14; i++) {
  const a = i / 14 * Math.PI * 2;
  circle(512 + Math.cos(a) * 396, 912 + Math.sin(a) * 84, 7, GOLD);
}
// framed photos on the wall (abstract blobs, no text)
function frame(x: number, y: number, w: number, h: number, inner: Col) {
  rrect(x - 7, y - 7, w + 14, h + 14, 8, BROWN);
  rrect(x, y, w, h, 4, inner);
}
frame(52, 356, 86, 108, hex("#bfe0dc"));
circle(82, 398, 17, SKIN2); circle(112, 392, 14, SKIN1); ellipse(95, 448, 34, 20, CORAL);
frame(888, 372, 84, 104, hex("#f6d7e0"));
circle(918, 412, 15, SKIN3); circle(946, 406, 13, SKIN4); ellipse(930, 456, 32, 19, TEAL);
// bunting swags across the top
function bunting(x0: number, x1: number, sag: number) {
  const cols = [CORAL, GOLD, TEAL, PINK, BLUE, MUSTARD, PURPLE, GREEN];
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([x0 + (x1 - x0) * t, 26 + Math.sin(t * Math.PI) * sag]);
  }
  path(pts, 4, BROWN);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, x = x0 + (x1 - x0) * t, y = 26 + Math.sin(t * Math.PI) * sag;
    const slope = Math.cos(t * Math.PI) * sag * Math.PI / (x1 - x0);
    const dx = 26, dy = slope * 26;
    poly([[x - dx, y - dy], [x + dx, y + dy], [x, y + 58]], cols[i % cols.length]);
    poly([[x - dx, y - dy], [x + dx, y + dy], [x, y + 58]], cols[i % cols.length]);
  }
}
bunting(-10, 512, 74);
bunting(512, 1034, 74);

// ---------- party props ----------
function balloon(cx: number, cy: number, rx: number, ry: number, c: Col, handX: number, handY: number) {
  bez([cx, cy + ry + 8], [cx + (handX - cx) * 0.2 + 18, (cy + handY) / 2], [handX, handY], 3, hex("#8a6a4a"));
  poly([[cx - 9, cy + ry - 2], [cx + 9, cy + ry - 2], [cx, cy + ry + 12]], c);
  ellipse(cx, cy, rx, ry, c);
  ellipse(cx - rx * 0.36, cy - ry * 0.38, rx * 0.3, ry * 0.42, WHITE);
  ellipse(cx - rx * 0.36, cy - ry * 0.38, rx * 0.3, ry * 0.42, c);
  ellipse(cx - rx * 0.4, cy - ry * 0.42, rx * 0.16, ry * 0.26, hex("#ffffff"));
}
function partyHat(cx: number, cy: number, w: number, h: number, c: Col, tilt = 0) {
  const tip: [number, number] = [cx + tilt, cy - h];
  poly([[cx - w / 2, cy], [cx + w / 2, cy], tip], c);
  // stripes clipped roughly by shrinking triangles
  for (let i = 1; i <= 3; i++) {
    const t = i / 4, y = cy - h * t, hw = w / 2 * (1 - t);
    line(cx + tilt * t - hw, y, cx + tilt * t + hw, y, 9, i % 2 ? WHITE : GOLD);
  }
  circle(tip[0], tip[1] - 4, w * 0.2, GOLD);
  circle(tip[0] - 5, tip[1] - 9, w * 0.1, hex("#ffe08a"));
}
function confetti(n: number, yMax: number) {
  const cols = [CORAL, GOLD, TEAL, PINK, BLUE, PURPLE, GREEN, MUSTARD];
  for (let i = 0; i < n; i++) {
    const x = 24 + rnd() * 976, y = 60 + rnd() * yMax, a = rnd() * Math.PI;
    if (Math.hypot(x - 512, y - 400) < 150) continue; // keep grandpa's face clean
    const c = cols[Math.floor(rnd() * cols.length)];
    if (rnd() < 0.45) circle(x, y, 4 + rnd() * 4, c);
    else line(x - Math.cos(a) * 9, y - Math.sin(a) * 9, x + Math.cos(a) * 9, y + Math.sin(a) * 9, 6, c);
  }
}
confetti(90, 560);

// balloons held at the edges (strings converge to hands drawn later)
balloon(96, 196, 52, 66, CORAL, 96, 512);
balloon(168, 150, 46, 58, TEAL, 96, 512);
balloon(70, 300, 42, 54, GOLD, 96, 512);
balloon(930, 188, 54, 68, BLUE, 946, 438);
balloon(856, 140, 45, 57, PINK, 946, 438);
balloon(958, 302, 42, 54, PURPLE, 946, 438);

// ---------- people helpers ----------
function eyes(cx: number, cy: number, gap: number, look: number, r = 7) {
  for (const s of [-1, 1]) {
    ellipse(cx + s * gap, cy, r + 4, r + 6, WHITE);
    circle(cx + s * gap + look, cy + 1, r - 1.5, BLACK);
    circle(cx + s * gap + look + 2, cy - 2, 2, WHITE);
  }
}
function brows(cx: number, cy: number, gap: number, c: Col, raise = 0) {
  for (const s of [-1, 1])
    arc(cx + s * gap, cy + 8 - raise, 15, Math.PI * 1.15, Math.PI * 1.85, 6, c, 10);
}
function cheeks(cx: number, cy: number, gap: number) {
  ellipse(cx - gap, cy, 13, 8, hex("#f49b7a"));
  ellipse(cx + gap, cy, 13, 8, hex("#f49b7a"));
}
function arm(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
             sleeve: Col, skin: Col, w = 34) {
  line(x1, y1, x2, y2, w + 7, INK);
  line(x1, y1, x2, y2, w, sleeve);
  line(x2, y2, x3, y3, w - 4, INK);
  line(x2, y2, x3, y3, w - 11, sleeve);
  const wx = x2 + (x3 - x2) * 0.68, wy = y2 + (y3 - y2) * 0.68;
  line(wx, wy, x3, y3, w - 13, skin);
  circle(x3, y3, (w - 8) / 2, INK);
  circle(x3, y3, (w - 11) / 2, skin);
}
function head(cx: number, cy: number, r: number, skin: Col) {
  circle(cx - r * 0.98, cy + 4, r * 0.24, skin);
  circle(cx + r * 0.98, cy + 4, r * 0.24, skin);
  ellipse(cx, cy, r * 0.92, r, skin);
}

// ---------- back row: dad with popper (left), teen with balloons (right) ----------
// dad, frozen just after the popper went off, other hand flying to his mouth
(function dad() {
  const cx = 128, cy = 398;
  poly([[cx - 62, 640], [cx - 52, 478], [cx + 52, 478], [cx + 62, 640]], BLUE);       // torso
  rrect(cx - 56, 624, 46, 190, 16, NAVY); rrect(cx + 12, 624, 46, 190, 16, NAVY);     // legs
  ellipse(cx - 36, 826, 34, 14, BLACK); ellipse(cx + 38, 826, 34, 14, BLACK);
  arm(cx - 48, 500, cx - 88, 420, cx - 84, 332, BLUE, SKIN2);                        // popper arm up
  // party popper + burst
  poly([[cx - 102, 354], [cx - 66, 354], [cx - 84, 302]], GOLD);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.34;
    line(cx - 84, 300, cx - 84 + Math.cos(a) * 58, 300 + Math.sin(a) * 58, 6,
      [CORAL, TEAL, PINK, GOLD][i % 4]);
    circle(cx - 84 + Math.cos(a) * 70, 300 + Math.sin(a) * 70, 6, [CORAL, TEAL, PINK, GOLD][i % 4]);
  }
  head(cx, cy, 56, SKIN2);
  arc(cx, cy - 14, 52, Math.PI * 1.02, Math.PI * 1.98, 30, BLACK, 46);                // hair
  partyHat(cx + 30, cy - 52, 54, 78, TEAL, 16);
  eyes(cx, cy + 2, 21, 6); brows(cx, cy - 26, 21, BLACK, 6); cheeks(cx, cy + 26, 36);
  ellipse(cx + 4, cy + 34, 13, 16, hex("#7a2e22"));                                   // O mouth
  ellipse(cx + 4, cy + 40, 8, 7, hex("#c65a4a"));
  arm(cx + 48, 500, cx + 68, 568, cx + 24, 456, BLUE, SKIN2);                         // hand to mouth
})();
// teen holding the balloon bunch, mid-shout, catching himself
(function teen() {
  const cx = 894, cy = 390;
  poly([[cx - 60, 636], [cx - 50, 470], [cx + 50, 470], [cx + 60, 636]], GREEN);
  rrect(cx - 54, 620, 44, 196, 16, hex("#4a3b63")); rrect(cx + 12, 620, 44, 196, 16, hex("#4a3b63"));
  ellipse(cx - 34, 828, 34, 14, WHITE); ellipse(cx + 36, 828, 34, 14, WHITE);
  ellipse(cx - 34, 822, 34, 12, CORAL); ellipse(cx + 36, 822, 34, 12, CORAL);
  arm(cx - 46, 492, cx - 72, 548, cx - 16, 450, GREEN, SKIN3);                        // hand up to mouth
  head(cx, cy, 55, SKIN3);
  for (let i = 0; i < 7; i++) circle(cx - 42 + i * 14, cy - 44 - Math.sin(i / 6 * Math.PI) * 12, 17, BLACK);
  partyHat(cx - 34, cy - 50, 52, 76, CORAL, -18);
  eyes(cx, cy + 4, 20, -6); brows(cx, cy - 24, 20, BLACK, 6); cheeks(cx, cy + 28, 35);
  ellipse(cx - 4, cy + 36, 14, 17, hex("#5e241b"));
  ellipse(cx - 4, cy + 43, 9, 7, hex("#c65a4a"));
  arm(cx + 46, 492, cx + 76, 512, cx + 52, 438, GREEN, SKIN3, 30);                 // balloon hand up
})();
// redraw teen's balloon hand over the strings' convergence point
circle(946, 438, 17, INK); circle(946, 438, 13, SKIN3);

// ---------- the armchair ----------
ellipse(512, 866, 238, 34, hex("#000000")); // (shadow, repainted by rug tone below)
ellipse(512, 862, 238, 32, RUG2);
rrect(348, 292, 328, 486, 92, CHAIR_D);
rrect(362, 306, 300, 458, 82, CHAIR);
rrect(392, 332, 240, 400, 66, CHAIR_L);
// tufting buttons
for (const bx of [452, 512, 572]) for (const by of [392, 472, 552]) {
  circle(bx, by, 7, CHAIR_D); circle(bx - 2, by - 2, 3, CHAIR_L);
}
// wing sides
ellipse(352, 472, 46, 104, CHAIR, 0.1);
ellipse(672, 472, 46, 104, CHAIR, -0.1);
ellipse(354, 472, 31, 86, CHAIR_L, 0.1);
ellipse(670, 472, 31, 86, CHAIR_L, -0.1);
// chair legs
rrect(386, 776, 30, 66, 8, BROWN); rrect(608, 776, 30, 66, 8, BROWN);

// ---------- grandpa, fast asleep ----------
(function grandpa() {
  const cx = 512;
  // torso: teal cardigan over a cream shirt
  poly([[cx - 104, 700], [cx - 92, 486], [cx - 40, 452], [cx + 40, 452], [cx + 92, 486], [cx + 104, 700]], TEAL);
  poly([[cx - 38, 452], [cx + 38, 452], [cx, 580]], CREAM);
  line(cx - 38, 452, cx, 580, 7, hex("#17635c")); line(cx + 38, 452, cx, 580, 7, hex("#17635c"));
  for (const by of [596, 636, 676]) circle(cx, by, 7, GOLD);
  // arms resting along the chair arms, hands slack
  arm(cx - 88, 510, cx - 148, 600, cx - 142, 668, TEAL, SKIN1, 42);
  arm(cx + 88, 510, cx + 148, 600, cx + 142, 668, TEAL, SKIN1, 42);
  // neck + head, tilted in sleep
  rrect(cx - 26, 428, 52, 44, 14, SKIN1);
  const hx = cx - 8, hy = 372;
  circle(hx - 88, hy + 10, 24, SKIN1); circle(hx + 88, hy + 2, 24, SKIN1);
  ellipse(hx, hy, 86, 94, SKIN1);
  ellipse(hx - 30, hy - 62, 40, 22, hex("#ffd2a0"));                                  // bald shine
  // white side hair puffs
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++)
    circle(hx + s * (76 - i * 6), hy - 34 + i * 26, 22 - i * 2, WHITE);
  circle(hx - 52, hy - 74, 20, WHITE); circle(hx + 46, hy - 78, 18, WHITE);
  // party hat slipped sideways on his head
  partyHat(hx + 44, hy - 82, 76, 104, CORAL, 34);
  // bushy white brows, peacefully closed eyes (curved lashes)
  arc(hx - 38, hy - 26, 24, Math.PI * 1.12, Math.PI * 1.88, 13, WHITE, 15);
  arc(hx + 38, hy - 30, 24, Math.PI * 1.12, Math.PI * 1.88, 13, WHITE, 15);
  arc(hx - 38, hy - 2, 22, Math.PI * 0.12, Math.PI * 0.88, 7, INK, 13);
  arc(hx + 38, hy - 6, 22, Math.PI * 0.12, Math.PI * 0.88, 7, INK, 13);
  // spectacles askew — one lens lower than the other
  ring(hx - 38, hy + 2, 34, 32, 6, BROWN);
  ring(hx + 40, hy - 8, 34, 32, 6, BROWN);
  line(hx - 4, hy - 4, hx + 6, hy - 10, 6, BROWN);
  line(hx - 72, hy - 2, hx - 90, hy - 14, 6, BROWN);
  line(hx + 74, hy - 12, hx + 90, hy - 26, 6, BROWN);
  // nose, cheeks, big white moustache, snoring O mouth
  ellipse(hx, hy + 30, 17, 22, hex("#eda873"));
  cheeks(hx, hy + 42, 62);
  ellipse(hx - 30, hy + 58, 38, 17, WHITE, 0.28);
  ellipse(hx + 30, hy + 56, 38, 17, WHITE, -0.28);
  ellipse(hx, hy + 80, 16, 19, hex("#7a2e22"));
  ellipse(hx, hy + 88, 10, 8, hex("#c65a4a"));
  // blanket over his lap, mustard with stripes and dots
  poly([[cx - 118, 648], [cx + 118, 648], [cx + 132, 806], [cx - 132, 806]], MUSTARD);
  for (let i = 0; i < 4; i++) line(cx - 122 + i * 4, 688 + i * 36, cx + 122 - i * 4, 688 + i * 36, 10, CORAL);
  for (let i = 0; i < 12; i++) circle(cx - 96 + (i % 6) * 38, 668 + Math.floor(i / 6) * 72, 7, CREAM);
  arc(cx, 648, 118, 0, Math.PI, 8, hex("#d98d1f"), 16);
  for (const fx of [-84, -42, 42, 84]) bez([cx + fx, 656], [cx + fx * 1.08, 730], [cx + fx * 1.12, 800], 6, hex("#d98d1f"));
  for (let i = 0; i < 13; i++) line(cx - 126 + i * 21, 806, cx - 126 + i * 21, 824, 6, GOLD);
  // pyjama legs + slippers poking out below the blanket
  rrect(cx - 86, 800, 56, 52, 14, hex("#7fb3c8")); rrect(cx + 30, 800, 56, 52, 14, hex("#7fb3c8"));
  ellipse(cx - 62, 862, 46, 20, CORAL); ellipse(cx + 62, 862, 46, 20, CORAL);
  ellipse(cx - 62, 850, 40, 14, hex("#f07a5f")); ellipse(cx + 62, 850, 40, 14, hex("#f07a5f"));
  circle(cx - 96, 848, 13, WHITE); circle(cx + 28, 848, 13, WHITE);                   // slipper pompoms
})();
// chair arms in front of his sleeves
ellipse(362, 664, 52, 118, CHAIR_D, 0.1);
ellipse(662, 664, 52, 118, CHAIR_D, -0.1);
ellipse(362, 650, 42, 100, CHAIR, 0.1);
ellipse(662, 650, 42, 100, CHAIR, -0.1);
ellipse(362, 574, 44, 30, CHAIR_L); ellipse(662, 574, 44, 30, CHAIR_L);
// his slack hands draped over the chair arms
circle(364, 584, 21, SKIN1); circle(660, 584, 21, SKIN1);
for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
  line(512 + s * 148 + (i - 1) * 13, 594, 512 + s * 148 + (i - 1) * 13, 618, 7, hex("#eda873"));
// slipped newspaper on the floor (grey columns, no words)
(function newspaper() {
  const pts: [number, number][] = [[196, 868], [308, 842], [330, 904], [220, 932]];
  poly(pts, hex("#f4efe2"));
  poly([[196, 868], [252, 855], [262, 920], [220, 932]], hex("#e7dfca"));
  for (let i = 0; i < 5; i++) {
    line(212 + i * 2, 878 + i * 11, 248 + i * 2, 868 + i * 11, 4, hex("#b9ac8e"));
    line(270 + i * 2, 866 + i * 11, 314 + i * 2, 856 + i * 11, 4, hex("#b9ac8e"));
  }
})();
// Zzz drifting up from the sleeper (drawn strokes, growing)
function zed(x: number, y: number, s: number, c: Col) {
  path([[x - s, y - s], [x + s, y - s], [x - s, y + s], [x + s, y + s]], s * 0.42, c);
}
zed(618, 316, 13, NAVY); zed(656, 272, 19, BLUE); zed(704, 216, 27, TEAL);

// ---------- front left: daughter with the lit cake ----------
(function daughter() {
  const cx = 244, cy = 420;
  poly([[cx - 74, 806], [cx - 54, 512], [cx + 54, 512], [cx + 74, 806]], CORAL);      // dress
  poly([[cx - 74, 806], [cx + 74, 806], [cx + 62, 742], [cx - 62, 742]], hex("#c9442c"));
  ellipse(cx - 34, 822, 32, 13, BLACK); ellipse(cx + 36, 822, 32, 13, BLACK);
  rrect(cx - 16, 470, 32, 34, 10, SKIN4);
  head(cx, cy, 58, SKIN4);
  arc(cx, cy - 16, 54, Math.PI * 0.95, Math.PI * 2.05, 34, hex("#6b3a1e"), 50);       // hair
  circle(cx - 4, cy - 72, 24, hex("#6b3a1e"));                                        // bun
  partyHat(cx + 38, cy - 58, 54, 80, GOLD, 20);
  eyes(cx, cy + 4, 22, 7); brows(cx, cy - 26, 22, hex("#6b3a1e"), 7); cheeks(cx, cy + 28, 38);
  ellipse(cx + 6, cy + 38, 12, 15, hex("#7a2e22"));                                   // held-back shout
  ellipse(cx + 6, cy + 44, 7, 6, hex("#c65a4a"));
  // both arms out, carrying the cake toward grandpa
  arm(cx + 44, 540, cx + 96, 586, cx + 128, 612, CORAL, SKIN4, 32);
  arm(cx - 44, 540, cx - 6, 606, cx + 58, 624, CORAL, SKIN4, 32);
})();
// the cake, three tiers, candles lit, on her tray
(function cake() {
  const cx = 372, base = 612;
  ellipse(cx, base + 8, 104, 16, hex("#c9d4d8"));                                    // tray
  ellipse(cx, base + 4, 104, 15, hex("#e8f0f2"));
  const tiers: [number, number, Col, Col][] = [
    [176, 52, PINK, hex("#f9c6d8")], [140, 48, CREAM, hex("#fff3d9")], [104, 44, hex("#8a5636"), hex("#a06a42")],
  ];
  let y = base;
  for (const [w, h, c, top] of tiers) {
    rrect(cx - w / 2, y - h, w, h, 10, c);
    ellipse(cx, y - h + 4, w / 2, 13, top);
    for (let i = 0; i < 7; i++) circle(cx - w / 2 + 16 + i * (w - 32) / 6, y - h + 16 + (i % 2) * 7, 6, WHITE);
    y -= h - 4;
  }
  // cherries + candles with flames leaning away from the sleeper
  for (const dx of [-38, 0, 38]) circle(cx + dx, y + 2, 10, RED);
  for (const dx of [-52, -26, 0, 26, 52]) {
    rrect(cx + dx - 5, y - 40, 10, 40, 4, dx % 52 === 0 ? BLUE : GOLD);
    ellipse(cx + dx + 3, y - 54, 8, 14, GOLD, 0.3);
    ellipse(cx + dx + 3, y - 52, 4, 8, hex("#fff3b0"), 0.3);
  }
  // her hands under the tray
  circle(cx - 66, base + 16, 15, SKIN4); circle(cx + 30, base + 18, 15, SKIN4);
})();

// ---------- front right: grandma shushing everyone ----------
(function grandma() {
  const cx = 774, cy = 428;
  poly([[cx - 72, 810], [cx - 52, 520], [cx + 52, 520], [cx + 72, 810]], PURPLE);
  poly([[cx - 72, 810], [cx + 72, 810], [cx + 60, 748], [cx - 60, 748]], hex("#653d85"));
  ellipse(cx - 32, 826, 31, 13, BLACK); ellipse(cx + 34, 826, 31, 13, BLACK);
  rrect(cx - 15, 478, 30, 32, 10, SKIN1);
  head(cx, cy, 57, SKIN1);
  arc(cx, cy - 18, 53, Math.PI * 0.95, Math.PI * 2.05, 32, GREY, 48);
  circle(cx + 2, cy - 72, 23, GREY);
  partyHat(cx - 40, cy - 56, 52, 76, PINK, -20);
  eyes(cx, cy + 4, 21, -7); brows(cx, cy - 26, 21, hex("#9a938a"), 7); cheeks(cx, cy + 28, 37);
  ring(cx - 21, cy + 4, 25, 24, 5, GOLD); ring(cx + 21, cy + 4, 25, 24, 5, GOLD);
  line(cx - 4, cy, cx + 4, cy, 5, GOLD);
  ellipse(cx - 2, cy + 40, 9, 11, hex("#7a2e22"));                                    // pursed shush
  // raised warning hand toward the family, finger-to-lips hand
  arm(cx + 44, 548, cx + 80, 514, cx + 78, 442, PURPLE, SKIN1, 32);
  for (let i = 0; i < 4; i++) line(cx + 78 + (i - 1.5) * 11, 430, cx + 78 + (i - 1.5) * 13, 400, 8, SKIN1);
  arm(cx - 44, 548, cx - 62, 606, cx - 8, 484, PURPLE, SKIN1, 32);
  line(cx - 8, 478, cx - 4, cy + 34, 11, SKIN1);                                      // finger to lips
})();

// ---------- tiptoeing grandkid, front left, streamer in hand ----------
(function kidLeft() {
  const cx = 282, cy = 714;
  rrect(cx - 34, 756, 30, 92, 12, TEAL);                                               // standing leg
  line(cx + 16, 762, cx + 58, 812, 30, TEAL);                                         // tiptoe leg kicked back
  ellipse(cx - 22, 860, 32, 13, RED);
  ellipse(cx + 72, 826, 30, 12, RED);
  poly([[cx - 46, 776], [cx - 40, 660], [cx + 40, 660], [cx + 46, 776]], GOLD);       // jumper
  head(cx, cy - 66, 46, SKIN2);
  arc(cx, cy - 80, 43, Math.PI * 0.98, Math.PI * 2.02, 26, BLACK, 38);
  partyHat(cx - 26, cy - 104, 46, 68, BLUE, -16);
  eyes(cx, cy - 62, 17, 6, 6); brows(cx, cy - 86, 17, BLACK, 6); cheeks(cx, cy - 40, 30);
  ellipse(cx + 4, cy - 30, 10, 12, hex("#7a2e22"));
  arm(cx + 38, 686, cx + 92, 648, cx + 122, 592, GOLD, SKIN2, 28);                    // reaching toward grandpa
  arm(cx - 38, 686, cx - 84, 724, cx - 96, 668, GOLD, SKIN2, 28);
  // curly streamer from the reaching hand
  bez([cx + 122, 592], [cx + 168, 556], [cx + 150, 512], 7, PINK);
  bez([cx + 122, 592], [cx + 182, 580], [cx + 190, 534], 7, TEAL);
})();
// ---------- grandkid front right, noisemaker stopped at his lips ----------
(function kidRight() {
  const cx = 728, cy = 714;
  rrect(cx - 32, 762, 29, 88, 12, NAVY); rrect(cx + 6, 762, 29, 88, 12, NAVY);
  ellipse(cx - 20, 862, 31, 13, WHITE); ellipse(cx + 24, 862, 31, 13, WHITE);
  poly([[cx - 45, 782], [cx - 39, 666], [cx + 39, 666], [cx + 45, 782]], hex("#e4573d"));
  line(cx - 42, 716, cx + 42, 716, 12, WHITE);
  head(cx, cy - 62, 45, SKIN4);
  for (let i = 0; i < 6; i++) circle(cx - 34 + i * 14, cy - 100 - Math.sin(i / 5 * Math.PI) * 9, 14, hex("#b3541e"));
  partyHat(cx + 28, cy - 100, 45, 66, GREEN, 16);
  eyes(cx, cy - 58, 16, -6, 6); brows(cx, cy - 82, 16, hex("#b3541e"), 6); cheeks(cx, cy - 36, 29);
  arm(cx - 37, 692, cx - 76, 648, cx - 34, 652, CORAL, SKIN4, 27);                    // noisemaker hand
  arm(cx + 37, 692, cx + 84, 730, cx + 96, 674, CORAL, SKIN4, 27);
  // party blower unrolled toward grandpa, frozen
  line(cx - 30, cy - 34, cx - 96, cy - 48, 13, GOLD);
  line(cx - 30, cy - 34, cx - 96, cy - 48, 6, CORAL);
  circle(cx - 102, cy - 49, 11, PINK);
})();

// wrapped presents waiting on the rug
function gift(x: number, y: number, w: number, h: number, c: Col, ribbon: Col) {
  rrect(x, y, w, h, 8, c);
  rrect(x - 6, y - 16, w + 12, 22, 8, c);
  rrect(x + w / 2 - 8, y - 16, 16, h + 16, 4, ribbon);
  ellipse(x + w / 2 - 16, y - 26, 17, 10, ribbon, -0.5);
  ellipse(x + w / 2 + 16, y - 26, 17, 10, ribbon, 0.5);
}
gift(84, 884, 104, 78, TEAL, GOLD);
gift(150, 922, 76, 56, PINK, WHITE);
gift(842, 888, 108, 76, PURPLE, GOLD);
gift(788, 928, 72, 52, CORAL, WHITE);
confetti(46, 760);

// ---------- downsample + PNG encode ----------
const out = new Uint8Array(S * S * 3);
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  let r = 0, g = 0, b = 0;
  for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
    const i = ((y * SS + dy) * W + x * SS + dx) * 3;
    r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
  }
  const o = (y * S + x) * 3, n = SS * SS;
  out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n);
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, data.length);
  const body = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) body[i] = type.charCodeAt(i);
  body.set(data, 4);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(body));
  const all = new Uint8Array(4 + body.length + 4);
  all.set(len, 0); all.set(body, 4); all.set(crc, 4 + body.length);
  return all;
}
const ihdr = new Uint8Array(13);
const dv = new DataView(ihdr.buffer);
dv.setUint32(0, S); dv.setUint32(4, S);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const raw = new Uint8Array(S * (S * 3 + 1));
for (let y = 0; y < S; y++) raw.set(out.subarray(y * S * 3, (y + 1) * S * 3), y * (S * 3 + 1) + 1);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
const dir = process.env.MAKEFUN_OUTPUT_DIR || ".";
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "entry.png"), png);
console.log(`entry.png ${S}x${S} ${png.length} bytes`);
