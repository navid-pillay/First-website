import { LOCATIONS } from "@/lib/locations";
import { camera, clamp01, EYE, smooth, Z } from "./camera";

// The map of Toronto on the tour: night falls, a few simple lines draw the
// lakeshore, the rivers and the main streets, and the club's locations light up
// one after another like beacons. Then you fly on through it. The city's lines
// are simplified by hand; the locations come from lib/locations.ts. ClubTour
// puts a clickable name beside each beacon.

type LatLng = [lat: number, lng: number];

const SHORE: LatLng[] = [[43.575, -79.56], [43.6, -79.505], [43.618, -79.484], [43.632, -79.47], [43.638, -79.452], [43.631, -79.425], [43.636, -79.397], [43.641, -79.375], [43.647, -79.352], [43.637, -79.335], [43.656, -79.316], [43.667, -79.293], [43.68, -79.262], [43.7, -79.23], [43.715, -79.2]];
const RIVERS: LatLng[][] = [
  [[43.632, -79.47], [43.65, -79.492], [43.664, -79.503], [43.682, -79.513], [43.7, -79.52], [43.722, -79.54], [43.75, -79.56]], // Humber
  [[43.647, -79.352], [43.667, -79.36], [43.681, -79.366], [43.692, -79.357], [43.703, -79.336], [43.715, -79.344], [43.728, -79.357], [43.74, -79.373], [43.75, -79.4], [43.765, -79.425]], // Don
];
const STREETS: { at: LatLng[]; major?: boolean }[] = [
  { at: [[43.709, -79.56], [43.722, -79.49], [43.73, -79.45], [43.752, -79.415], [43.759, -79.385], [43.767, -79.34], [43.776, -79.26]], major: true }, // 401
  { at: [[43.65, -79.348], [43.685, -79.361], [43.7, -79.336], [43.727, -79.332], [43.75, -79.333], [43.778, -79.34]], major: true }, // Don Valley
  { at: [[43.642, -79.377], [43.671, -79.387], [43.7066, -79.3984], [43.725, -79.402], [43.778, -79.415]], major: true }, // Yonge
  { at: [[43.641, -79.55], [43.65, -79.484], [43.656, -79.453], [43.665, -79.411], [43.671, -79.386], [43.677, -79.358], [43.684, -79.322], [43.69, -79.29], [43.705, -79.24]], major: true }, // Bloor and Danforth
  { at: [[43.683, -79.55], [43.699, -79.436], [43.7066, -79.398], [43.716, -79.345], [43.727, -79.29]] }, // Eglinton
  { at: [[43.7, -79.55], [43.716, -79.444], [43.725, -79.402], [43.737, -79.343], [43.748, -79.29]] }, // Lawrence
  { at: [[43.636, -79.4], [43.665, -79.411], [43.7, -79.425], [43.73, -79.433], [43.77, -79.443]] }, // Bathurst
  { at: [[43.7, -79.372], [43.712, -79.377], [43.735, -79.382], [43.757, -79.387], [43.775, -79.391]] }, // Bayview
  { at: [[43.638, -79.44], [43.656, -79.453], [43.69, -79.475], [43.75, -79.487]] }, // Keele
];

// Smooth curves through the points above.
const curve = (p: LatLng[]): LatLng[] => p.slice(0, -1).flatMap((b, i) => {
  const a = p[i - 1] ?? b, c = p[i + 1], d = p[i + 2] ?? c;
  return Array.from({ length: 8 }, (_, n): LatLng => {
    const t = n / 8, f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return [f(0), f(1)];
  });
}).concat([p[p.length - 1]]);
const LINES = [
  ...STREETS.map((s) => ({ at: curve(s.at), width: s.major ? 2 : 1.2, color: "#f2f2ee", strength: s.major ? 0.5 : 0.28 })),
  ...RIVERS.map((r) => ({ at: curve(r), width: 2, color: "#42e202", strength: 0.45 })),
  { at: curve(SHORE), width: 3.4, color: "#f2f2ee", strength: 1 },
];
// The lake, as halftone dots below the shoreline.
const shore = curve(SHORE);
const LAKE: { at: LatLng; r: number }[] = [];
for (let lng = -79.56; lng < -79.2; lng += 0.0068) for (let n = 0; n < 34; n++) {
  const lat = 43.72 - n * 0.0052, i = shore.findIndex((s) => s[1] > lng);
  if (i < 0) continue;
  const under = shore[i][0] - lat;
  if (under > 0.006) LAKE.push({ at: [lat, lng], r: 0.0012 + 0.0042 * Math.min(1, under / 0.07) });
}

/** Where each name sits: which side of its beacon, and how much higher or lower. */
const NAMES: Record<string, { side: 1 | -1; up?: number }> = {
  "head-office": { side: 1, up: 0.022 }, "east-york": { side: -1, up: -0.03 }, leaside: { side: 1 }, "forest-hill": { side: -1 }, danforth: { side: -1 },
  "north-toronto": { side: -1 }, "lawrence-park": { side: -1 }, "york-mills": { side: 1, up: 0.03 }, "bloor-west": { side: 1 },
};
/** Each kind has its own marker: a circle, a square and a diamond. Team training is usually at Crescent School, in Leaside. */
type Kind = "training" | "camp" | "team";
// Where the PA day camps run, besides East York (from the club's programs).
const CAMPS = [
  { id: "central-tech", name: "West Toronto", note: "Central Tech Stadium", kind: "camp" as Kind, lat: 43.6627, lng: -79.4113, side: 1 as const, up: 0, query: "Central Tech Stadium, Toronto, ON" },
  { id: "downsview", name: "North York", note: "The Hangar, Downsview Park", kind: "camp" as Kind, lat: 43.7466, lng: -79.479, side: 1 as const, up: 0, query: "The Hangar at Downsview Park, Toronto, ON" },
];
export const BEACONS = [
  ...LOCATIONS.map((l) => ({
    id: l.id, name: l.name, note: l.id === "head-office" ? "" : l.id === "leaside" ? "Crescent School" : l.venue || l.address.split(",")[0], kind: (l.id === "east-york" ? "camp" : l.id === "leaside" ? "team" : "training") as Kind, lat: l.lat, lng: l.lng,
    side: NAMES[l.id]?.side ?? 1, up: NAMES[l.id]?.up ?? 0, query: l.address || `${l.name}, Toronto, ON`,
  })),
  ...CAMPS,
];

/** The camera's stretch at the map, over which the beacons light in turn. */
export const LIGHTING = { from: Z.map - 1.18, to: Z.map - 0.98 };
const lit = (i: number) => smooth(0, 0.07, (camera.z - LIGHTING.from) / (LIGHTING.to - LIGHTING.from) - 0.02 - (i / BEACONS.length) * 0.86);
/** How far night has fallen. */
export const night = () => smooth(Z.map - 2.3, Z.map - 1.6, camera.z) * (1 - smooth(Z.map - 0.72, Z.map - 0.1, camera.z));

// The map leans back a little, its north further away. As it looks from the
// stop, a degree is k stage heights.
const project = ([lat, lng]: LatLng, w: number, h: number) => {
  // (On phones it is stretched upwards a little, so the names have room.)
  const k = Math.min(5.3, (5.3 * w) / h), up = (lat - 43.694) * Math.min(5.3, k * 1.35);
  const d = Z.map + up * 0.9 - camera.z;
  return { d, x: w / 2 + ((lng + 79.397) * 0.723 * k * h - camera.x) / d, y: h * EYE + ((0.02 - up) * h) / d };
};

/** Where a beacon's name goes on the stage, and how strongly it shows. */
export function beaconAt(i: number, w: number, h: number) {
  const b = BEACONS[i], p = project([b.lat, b.lng], w, h);
  if (p.d < 0.2) return null;
  const show = lit(i) * smooth(0.3, 0.6, p.d) * night();
  return { x: p.x + (b.side * (w < 860 ? 9 : 16)) / p.d, y: p.y - (b.up * h) / p.d, d: p.d, side: b.side, show };
}

export function drawMap(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const dark = night();
  if (dark <= 0) return;
  ctx.globalAlpha = dark; ctx.fillStyle = "#0d0f0e"; ctx.fillRect(0, 0, w, h);
  const drawn = smooth(Z.map - 2.15, Z.map - 1.2, camera.z);
  // The lake
  ctx.globalAlpha = dark * drawn * 0.5; ctx.fillStyle = "#f2f2ee"; ctx.beginPath();
  for (const { at, r } of LAKE) {
    const p = project(at, w, h), rad = (r * h) / p.d;
    if (p.d < 0.2 || p.x < 0 || p.x > w || p.y > h) continue;
    ctx.moveTo(p.x + rad, p.y); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
  }
  ctx.fill();
  // The city's lines, drawing themselves
  ctx.lineCap = ctx.lineJoin = "round";
  LINES.forEach((l, n) => {
    const upTo = clamp01(drawn * 1.5 - (LINES.length - 1 - n) * 0.035) * (l.at.length - 1);
    ctx.globalAlpha = dark * l.strength; ctx.strokeStyle = l.color; ctx.beginPath();
    let on = false, width = l.width;
    for (let i = 0; i <= upTo; i++) {
      const p = project(l.at[i], w, h);
      if (p.d < 0.15) { on = false; continue; }
      if (on) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      on = true; width = l.width / p.d;
    }
    ctx.lineWidth = Math.min(8, width); ctx.stroke();
  });
  // The beacons
  const now = performance.now() / 1000;
  BEACONS.forEach((b, i) => {
    const on = lit(i), p = project([b.lat, b.lng], w, h);
    if (on <= 0 || p.d < 0.2) return;
    const s = (Math.min(1, w / 900 + 0.25) * h) / 900 / p.d, a = dark * smooth(0.2, 0.5, p.d);
    // A flash as it lights, then a steady glow with rings going out.
    const glow = (62 + 110 * Math.sin(Math.PI * on)) * s, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glow);
    g.addColorStop(0, "rgba(66,226,2,0.75)"); g.addColorStop(0.35, "rgba(66,226,2,0.22)"); g.addColorStop(1, "rgba(66,226,2,0)");
    ctx.globalAlpha = a * on; ctx.fillStyle = g; ctx.fillRect(p.x - glow, p.y - glow, glow * 2, glow * 2);
    ctx.strokeStyle = ctx.fillStyle = "#42e202"; ctx.lineWidth = 1.6 * s;
    const t = (now * 0.55 + i * 0.37) % 1;
    ctx.globalAlpha = a * on * (1 - t); ctx.beginPath(); ctx.arc(p.x, p.y, (8 + 30 * t) * s, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = a * on;
    ctx.beginPath();
    if (b.kind === "camp") ctx.rect(p.x - 7 * s, p.y - 7 * s, 14 * s, 14 * s);
    else if (b.kind === "team") { const q = 11 * s; ctx.moveTo(p.x, p.y - q); ctx.lineTo(p.x + q, p.y); ctx.lineTo(p.x, p.y + q); ctx.lineTo(p.x - q, p.y); }
    else ctx.arc(p.x, p.y, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(p.x, p.y, 2.8 * s, 0, Math.PI * 2); ctx.fill();
  });
  ctx.lineCap = "butt"; ctx.lineJoin = "miter"; ctx.globalAlpha = 1;
}
