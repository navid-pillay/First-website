import { camera, clamp01, EYE, smooth, START, Z } from "./camera";

// Draws the club tour's world on one canvas, in the poster's ink and green:
// the players' tunnel, the pitch with its lines and mowing stripes, stands of
// halftone dots, floodlights, the three players (halftone, from the photo),
// the goal, floating green blobs, and a football that leads the way and ends
// up in the net. World units: x and y in stage heights (y down, 0 at eye
// level), z along the path (see camera.ts).

const INK = "#0d0f0e", GREEN = "#42e202", PAPER = "#f2f2ee";
const GROUND = 0.42, NEAR = 0.12, FAR = 9;
const TOUCH = 1.7; // the touchlines' distance from the middle

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type V3 = [number, number, number];

// ---- The football: a truncated icosahedron ----
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO: V3[] = ([[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]] as V3[]);
const unit = ([x, y, z]: V3): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const third = (a: V3, b: V3): V3 => unit([(2 * a[0] + b[0]) / 3, (2 * a[1] + b[1]) / 3, (2 * a[2] + b[2]) / 3]);
const near = (a: V3, b: V3) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < 0.01;
const SEAMS: [V3, V3][] = [];
const PATCHES: V3[][] = ICO.map((a, i) => {
  const ns = ICO.filter((b) => near(a, b));
  ICO.forEach((b, j) => { if (j > i && near(a, b)) SEAMS.push([third(a, b), third(b, a)]); });
  // Order the neighbours round the corner, so the pentagon doesn't cross itself.
  const ordered = [ns.shift()!];
  while (ns.length) ordered.push(ns.splice(ns.findIndex((n) => near(n, ordered[ordered.length - 1])), 1)[0]);
  return ordered.map((n) => third(a, n));
});

// ---- Halftone players, sampled once from the photo ----
const KIDS = { src: "/draft/kids-tone.webp", ratio: 905 / 1600, cols: 170 };
type Dots = { x: Float32Array; y: Float32Array; k: Float32Array; green: Uint8Array; n: number };

function sampleKids(photo: HTMLImageElement): Dots | null {
  const cols = KIDS.cols, rows = Math.round(cols * KIDS.ratio);
  const off = document.createElement("canvas");
  off.width = cols; off.height = rows;
  const o = off.getContext("2d", { willReadFrequently: true });
  if (!o) return null;
  o.imageSmoothingQuality = "high";
  o.drawImage(photo, 0, 0, cols, rows);
  const px = o.getImageData(0, 0, cols, rows).data;
  const alpha = (c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : px[(r * cols + c) * 4 + 3] / 255);
  const x: number[] = [], y: number[] = [], k: number[] = [], green: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = alpha(c, r);
    let size = 0, g = 0;
    if (a >= 0.5) {
      // Dark = big dot, with skin kept light (as on the Power Soccer page).
      const L = px[(r * cols + c) * 4] / 255;
      size = a * clamp01(1.02 - Math.pow(clamp01((L - 0.05) / 0.8), 0.8));
    } else if (r < rows - 2 && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dc, dr]) => alpha(c + dc, r + dr) >= 0.5)) { size = 0.6; g = 1; }
    if (size < 0.06) continue;
    x.push((c + 0.5) / cols - 0.5); y.push((r + 0.5) / cols - KIDS.ratio); k.push(size); green.push(g);
  }
  return { x: Float32Array.from(x), y: Float32Array.from(y), k: Float32Array.from(k), green: Uint8Array.from(green), n: x.length };
}

// ---- Green blobs, drawn once by the browser with the hero's gooey filter ----
const BLOB_SHAPES = [
  { w: 260, h: 150, dots: [[60, 60, 34], [122, 44, 22], [170, 74, 30], [222, 50, 12], [96, 112, 14], [20, 116, 8]], trail: "60,60 122,44 170,74", width: 26 },
  { w: 200, h: 220, dots: [[110, 50, 36], [80, 110, 24], [118, 160, 30], [150, 200, 12], [40, 60, 11]], trail: "110,50 80,110 118,160", width: 26 },
];
const BLOBS: [shape: number, x: number, y: number, z: number, width: number][] = [
  [1, -0.5, -0.12, 4.6, 0.16], [0, 0.62, -0.3, 5.4, 0.26], [0, -0.7, -0.34, 9.6, 0.26], [1, 0.62, -0.16, 10, 0.18],
  [0, 0.55, -0.36, 14.4, 0.24], [1, -0.66, -0.3, 20.6, 0.18], [0, 0.6, -0.34, 21.4, 0.24],
];
function blobImage(b: (typeof BLOB_SHAPES)[number]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${b.w * 3}" height="${b.h * 3}" viewBox="0 0 ${b.w} ${b.h}"><filter id="g" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="9"/><feColorMatrix values="0 0 0 0 0.259 0 0 0 0 0.886 0 0 0 0 0.008 0 0 0 24 -11"/></filter><g filter="url(#g)" stroke="#000" stroke-width="${b.width}" stroke-linecap="round" stroke-linejoin="round"><polyline points="${b.trail}" fill="none"/>${b.dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="none"/>`).join("")}</g></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return img;
}

/** Starts the world on a canvas; returns draw(seconds), resize() and nothing to clean up. */
export function createWorld(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let w = 0, h = 0;
  let kids: Dots | null = null;
  const photo = new Image();
  photo.onload = () => { kids = sampleKids(photo); };
  photo.src = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${KIDS.src}`;
  const blobs = BLOB_SHAPES.map(blobImage);
  let bounce = 0, spin = 0, lastZ = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const sx = (x: number, d: number) => w / 2 + (x * h - camera.x) / d;
  const sy = (y: number, d: number) => h * EYE + (y * h) / d;
  /** How strongly something at distance d shows: far things sink into the paper. */
  const fog = (d: number) => 1 - smooth(4, FAR, d);

  /** A line in the world, cut off just in front of the camera and fading with distance. */
  const line = (a: V3, b: V3, width: number, color = INK, strength = 1) => {
    let [ax, ay, az] = a, [bx, by, bz] = b;
    if (az > bz) { [ax, ay, az, bx, by, bz] = [bx, by, bz, ax, ay, az]; }
    const da = az - camera.z, db = bz - camera.z;
    if (db <= NEAR || da >= FAR) return;
    if (da < NEAR) { const t = (NEAR - da) / (db - da); ax += (bx - ax) * t; ay += (by - ay) * t; az += (bz - az) * t; }
    // Long lines are drawn in pieces, so they thin out and fade as they recede.
    const pieces = Math.max(1, Math.min(14, Math.ceil((bz - az) / 0.7)));
    ctx.strokeStyle = color;
    for (let i = 0; i < pieces; i++) {
      const t0 = i / pieces, t1 = (i + 1) / pieces;
      const d0 = az + (bz - az) * t0 - camera.z, d1 = az + (bz - az) * t1 - camera.z, mid = (d0 + d1) / 2;
      if (d0 > FAR) break;
      ctx.globalAlpha = strength * fog(mid);
      ctx.lineWidth = Math.min(5, Math.max(0.7, width / mid));
      ctx.beginPath();
      ctx.moveTo(sx(ax + (bx - ax) * t0, d0), sy(ay + (by - ay) * t0, d0));
      ctx.lineTo(sx(ax + (bx - ax) * t1, d1), sy(ay + (by - ay) * t1, d1));
      ctx.stroke();
    }
  };
  const ground = (x0: number, z0: number, x1: number, z1: number, width = 2, color = INK, strength = 0.85) => line([x0, GROUND, z0], [x1, GROUND, z1], width, color, strength);
  const circle = (cx: number, cz: number, rx: number, rz: number, a0: number, a1: number, width: number, color: string) => {
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n;
      ground(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz, cx + Math.cos(b) * rx, cz + Math.sin(b) * rz, width, color, 1);
    }
  };
  const dot = (x: number, y: number, z: number, r: number) => {
    const d = z - camera.z;
    if (d < 0.2 || d > FAR) return;
    const px = sx(x, d), py = sy(y, d), rad = (r * h * fog(d) * smooth(0.2, 0.5, d)) / d;
    if (rad < 0.3 || px < -rad || px > w + rad || py < -rad || py > h + rad) return;
    ctx.moveTo(px + rad, py);
    ctx.arc(px, py, rad, 0, Math.PI * 2);
  };

  /** The tunnel's half-width: narrower on phones, so its walls stay in view. */
  const tunnelHalf = () => Math.min(0.8, (0.52 * w) / h);
  const lamp = (x: number, y: number, r: number, strength: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${strength})`); g.addColorStop(0.18, `rgba(255,255,255,${strength * 0.75})`); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  /** The way in: a dark tunnel of halftone dots, with floodlights blazing at its mouth. */
  const tunnel = () => {
    const c = camera.z, half = tunnelHalf(), top = -0.4, from = START - 1, end = Z.tunnelEnd, light = "#f2f2ee";
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = light;
    ctx.beginPath();
    for (let n = 0; from + n * 0.11 < end; n++) {
      const z = from + n * 0.11;
      for (let i = 1; i < 13; i++) {
        const y = top + ((GROUND - top) * i) / 13;
        const r = 0.003 + 0.011 * Math.pow(i / 13, 1.6) * (0.75 + 0.5 * hash(n, i));
        dot(-half, y, z, r); dot(half, y, z, r);
      }
    }
    ctx.fill();
    for (const x of [-half, half]) for (const y of [top, GROUND]) line([x, y, from], [x, y, end], 2, light);
    for (let z = from; z < end; z += 1.1) {
      line([-half, top, z], [half, top, z], 2, light); line([-half, top, z], [-half, GROUND, z], 2, light); line([half, top, z], [half, GROUND, z], 2, light);
      ground(-half, z, half, z, 1, light, 0.35);
      if (z > Z.start + 1) line([0, top, z + 0.25], [0, top, z + 0.8], 7, GREEN); // (not behind the opening title)
    }
    // The mouth: a white opening, and two banks of floodlights whose glare
    // grows until it fills the view.
    const d = Math.max(0.3, end - c), glare = smooth(8, 1, d);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.fillRect(sx(-half, d), sy(top, d), (2 * half * h) / d, ((GROUND - top) * h) / d);
    lamp(sx(0, d), sy(0, d), h * (0.35 + 1.7 * glare) , 0.35 + 0.6 * glare);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      lamp(sx(s * (half * 0.45 + i * 0.13), d), sy(top + 0.12 + j * 0.13, d), (h * (0.16 + 0.3 * glare)) / Math.max(0.8, d * 0.6), 0.8);
    }
  };

  const pitch = () => {
    const start = Z.pitch, end = Z.goal, mid = (start + end) / 2;
    if (start - camera.z > FAR) return;
    // Mowing stripes.
    ctx.fillStyle = INK;
    for (let z = start, i = 0; z < end; z += 1.04, i++) {
      if (i % 2) continue;
      const d0 = Math.max(NEAR, z - camera.z), d1 = z + 1.04 - camera.z;
      if (d1 <= NEAR || d0 > FAR) continue;
      ctx.globalAlpha = 0.05 * fog(d0);
      ctx.beginPath();
      ctx.moveTo(sx(-TOUCH, d0), sy(GROUND, d0)); ctx.lineTo(sx(TOUCH, d0), sy(GROUND, d0));
      ctx.lineTo(sx(TOUCH, d1), sy(GROUND, d1)); ctx.lineTo(sx(-TOUCH, d1), sy(GROUND, d1));
      ctx.fill();
    }
    ground(-TOUCH, start, -TOUCH, end, 2.6); ground(TOUCH, start, TOUCH, end, 2.6);
    ground(-TOUCH, start, TOUCH, start, 2.6); ground(-TOUCH, end, TOUCH, end, 2.6);
    ground(-TOUCH, mid, TOUCH, mid, 2.6);
    circle(0, mid, 0.75, 1.5, 0, Math.PI * 2, 3.4, GREEN);
    for (const [z, dir] of [[start, 1], [end, -1]]) {
      for (const [x, deep] of [[1.1, 3.2], [0.72, 1.3]]) {
        ground(-x, z, -x, z + deep * dir, 2.2); ground(x, z, x, z + deep * dir, 2.2); ground(-x, z + deep * dir, x, z + deep * dir, 2.2);
      }
      circle(0, z + 3.2 * dir, 0.45, 0.8 * dir, 0, Math.PI, 2.2, INK);
    }
    // Stands: rows of halftone dots climbing away from the touchlines, the
    // odd supporter in green, and an end stand behind the goal.
    const quiet = 1 - 0.7 * smooth(end - 3, end - 1.4, camera.z); // the end stand steps back behind the contact details
    for (const green of [false, true]) {
      ctx.globalAlpha = green ? 1 : 0.8;
      ctx.fillStyle = green ? GREEN : INK;
      ctx.beginPath();
      const first = Math.ceil(Math.max(start + 0.4, camera.z + 0.2) / 0.17);
      for (let n = first; n * 0.17 < Math.min(end + 2, camera.z + FAR); n++) {
        for (let r = 0; r < 6; r++) {
          const v = hash(n, r);
          if ((v > 0.93) !== green) continue;
          const size = green ? 0.026 : 0.01 + 0.018 * v;
          dot(-2.15 - r * 0.17, 0.24 - r * 0.075, n * 0.17, size); dot(2.15 + r * 0.17, 0.24 - r * 0.075, n * 0.17, size);
        }
      }
      for (let i = -14; i <= 14; i++) for (let r = 0; r < 7; r++) {
        const v = hash(i + 50, r + 9);
        if ((v > 0.93) === green) dot(i * 0.16, 0.26 - r * 0.1, end + 2 + r * 0.2, (green ? 0.028 : 0.01 + 0.018 * v) * quiet);
      }
      ctx.fill();
    }
    // Floodlights.
    for (const z of [4.6, 7.6, 12.6, 17.4, 21]) for (const s of [-1, 1]) {
      // They come up out of the paper late, so they never stand behind a headline.
      const up = 1 - smooth(2.7, 3.8, z - camera.z);
      if (up <= 0) continue;
      const x = 1.95 * s, topY = -1.02;
      line([x, GROUND, z], [x, topY, z], 5, INK, up);
      line([x - 0.24, topY, z], [x + 0.24, topY, z], 3, INK, up); line([x - 0.24, topY + 0.15, z], [x + 0.24, topY + 0.15, z], 3, INK, up);
      ctx.globalAlpha = up; ctx.fillStyle = INK; ctx.beginPath();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) dot(x - 0.21 + i * 0.14, topY + j * 0.15, z - 0.02, 0.05);
      ctx.fill();
      ctx.fillStyle = GREEN; ctx.beginPath();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) dot(x - 0.21 + i * 0.14, topY + j * 0.15, z - 0.03, 0.022);
      ctx.fill();
    }
  };

  const players = () => {
    const d0 = Z.soccer + 0.12 - camera.z;
    if (!kids || d0 < 0.2 || d0 > 5) return;
    const phone = w < 860;
    // Sized to the window's width, but never up into the text above them.
    const width = Math.min(phone ? w * 1.02 : w * 0.56, (phone ? 0.44 : 0.62) * h / KIDS.ratio), centre = phone ? 0 : w * 0.47 - width / 2;
    const show = 1 - smooth(3, 5, d0), cell = width / KIDS.cols;
    ctx.globalAlpha = show;
    for (let kind = 0; kind < 2; kind++) {
      ctx.fillStyle = kind ? GREEN : INK;
      ctx.beginPath();
      for (let i = 0; i < kids.n; i++) {
        if (kids.green[i] !== kind) continue;
        // Each dot stands a little nearer or further, so they part as you pass.
        const d = d0 + (hash(i, 3) - 0.5) * 0.16 * smooth(0.9, 0.4, d0);
        if (d < 0.15) continue;
        const x = w / 2 + (centre + kids.x[i] * width - camera.x) / d, y = h * EYE + (GROUND * h + 0.03 * h + kids.y[i] * width) / d;
        const r = (cell * 0.56 * kids.k[i] * smooth(0.15, 0.5, d)) / d;
        if (r < 0.2 || x < -r || x > w + r || y < -r || y > h + r) continue;
        if (r < 0.9) ctx.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
        else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
      }
      ctx.fill();
    }
  };

  const floaters = () => {
    ctx.globalCompositeOperation = "multiply";
    for (const [shape, x, y, z, width] of BLOBS) {
      const d = z - camera.z, img = blobs[shape];
      if (d < 0.35 || d > 7 || !img.complete || !img.naturalWidth) continue;
      ctx.globalAlpha = smooth(0.35, 0.7, d) * (1 - smooth(4, 7, d));
      const bw = (width * h) / d, bh = (bw * img.naturalHeight) / img.naturalWidth;
      ctx.drawImage(img, sx(x, d) - bw / 2, sy(y, d) - bh / 2, bw, bh);
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const goalHalf = () => Math.min(0.86, (0.47 * w) / h);
  const GOAL_TOP = -0.22;

  const goal = (ballX: number, ballY: number, ballZ: number) => {
    const z = Z.goal;
    if (z - camera.z > FAR) return;
    const g = goalHalf(), back = z + 0.7;
    // The net, pushed out where the ball has hit it.
    const push = smooth(z + 0.2, back, ballZ) * 0.16;
    const knot = (x: number, y: number): V3 => [x, y, back + push * Math.exp(-((x - ballX) ** 2 + (y - ballY) ** 2) / 0.03)];
    const cols = 18, rows = 9;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const x = -g + (2 * g * i) / cols, y = GOAL_TOP + 0.05 + ((GROUND - GOAL_TOP - 0.05) * j) / rows;
      if (i < cols) line(knot(x, y), knot(x + (2 * g) / cols, y), 1, INK, 0.3);
      if (j < rows) line(knot(x, y), knot(x, y + (GROUND - GOAL_TOP - 0.05) / rows), 1, INK, 0.3);
    }
    for (let j = 0; j <= rows; j++) for (const s of [-1, 1]) {
      const y = GOAL_TOP + ((GROUND - GOAL_TOP) * j) / rows;
      line([s * g, y, z], [s * g, y + 0.02, back], 1, INK, 0.3);
    }
    for (let i = 0; i <= cols; i++) { const x = -g + (2 * g * i) / cols; line([x, GOAL_TOP, z], [x, GOAL_TOP + 0.05, back], 1, INK, 0.3); }
    line([-g, GROUND, z], [-g, GOAL_TOP, z], 9); line([g, GROUND, z], [g, GOAL_TOP, z], 9); line([-g - 0.005, GOAL_TOP, z], [g + 0.005, GOAL_TOP, z], 9);
  };

  const ball = (x: number, y: number, z: number) => {
    const d = z - camera.z, R = 0.062;
    if (d < 0.2 || d > FAR) return;
    const px = sx(x, d), py = sy(y, d), r = (R * h) / d;
    // Shadow on the grass.
    ctx.globalAlpha = 0.28 * (1 - Math.min(0.7, (GROUND - R - y) * 2)); ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(px, sy(GROUND, d), r * 1.05, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    const ca = Math.cos(spin), sa = Math.sin(spin), cb = Math.cos(0.5), sb = Math.sin(0.5);
    const turn = ([a, b, c]: V3): V3 => { const y1 = b * ca - c * sa, z1 = b * sa + c * ca; return [a * cb - y1 * sb, a * sb + y1 * cb, z1]; };
    ctx.save(); ctx.clip();
    for (const [a, b] of SEAMS) {
      const p = turn(a), q = turn(b);
      if (p[2] + q[2] > 0) continue;
      ctx.beginPath(); ctx.moveTo(px + p[0] * r, py + p[1] * r); ctx.lineTo(px + q[0] * r, py + q[1] * r); ctx.stroke();
    }
    ctx.fillStyle = INK;
    for (const patch of PATCHES) {
      const pts = patch.map(turn);
      if (pts.reduce((s, p) => s + p[2], 0) > 0.6) continue;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(px + p[0] * r, py + p[1] * r) : ctx.moveTo(px + p[0] * r, py + p[1] * r))); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    const c = camera.z;
    const inside = c < -0.9; // still in the tunnel (then the hero has the stage)
    canvas.style.opacity = inside ? "1" : smooth(0.35, 1.7, c).toFixed(3);
    if (!inside && c < 0.35) return;
    // The ball runs ahead, bouncing while you move and settling when you stop.
    const lead = 1.9 - 0.45 * smooth(Z.goal - 3, Z.goal - 1, c);
    const bz = c + lead;
    spin -= (c - lastZ) * 5; lastZ = c;
    bounce += (Math.min(1, camera.speed / 2.2) - bounce) * 0.06;
    const inGoal = smooth(Z.goal - 4, Z.goal - 1.2, c);
    const bx = (-Math.sin((bz + 5) * 0.62) * 0.52 * (1 - inGoal) + goalHalf() * 0.8 * inGoal) * Math.min(1, w / h);
    const by = GROUND - 0.062 - Math.abs(Math.sin(bz * 1.5)) * 0.3 * bounce;
    if (inside) {
      tunnel();
      if (bz < Z.tunnelEnd) ball(bx, by, bz);
      ctx.globalAlpha = 1;
      return;
    }
    // On phones the players fill the width, so the ball stays out of sight behind them.
    const showBall = c > 1.1 && !(w < 860 && bz > Z.soccer && c < Z.soccer - 0.4);

    pitch();
    goal(bx, by, bz);
    floaters();
    if (showBall && bz > Z.soccer + 0.12) ball(bx, by, bz);
    players();
    if (showBall && bz <= Z.soccer + 0.12) ball(bx, by, bz);
    ctx.globalAlpha = 1;
  };

  return { resize, draw };
}
