// The club tour's camera, shared by everything that draws it (the page layers,
// the world canvas and the hero's halftone player). It moves along z; one unit
// is the distance at which things are seen at their designed size.

/** Live camera: z along the path, x sideways (px), heroX the same for the hero (which it steers through), and how fast it is moving. */
export const camera = { z: 0, x: 0, heroX: 0, speed: 0 };

/** The vanishing point's height on the stage (0 top, 1 bottom). */
export const EYE = 0.46;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Where things stand along the path. The tour starts outside, in the stadium
// grounds, and goes through the gates, the concourse, the changeroom and the
// players' tunnel, meeting all the club's information on the way. The tunnel's
// lights white out the view, which clears on the hero at z 0, with the player
// and then the pitch beyond it.
export const START = -44;
export const Z = {
  start: START + 1, club: -40.2, map: -36.2, football: -34, gate: -32, // the grounds
  split: -28.8, programs: -25.4, contact: -21.8, shirt: -20.5, changeroom: -20, // the concourse, up to the changeroom door
  values: -16.6, mission: -13.6, crest: -11.9, tunnel: -11.4, // the changeroom, up to the tunnel door
  academy: -8.2, joining: -4.9, tunnelEnd: -1.6,
  player: 2.4, pitch: 3.2, soccer: 7, fc: 12, goal: 22,
};

// The ride: [scroll length, camera z at its end, kind].
// "go" eases from stop to stop; "stay" barely drifts, so there is time to
// read; "pass" moves at an even speed (while the map lights up).
type Leg = [length: number, to: number, kind: "go" | "stay" | "pass"];
const DRIFT = 0.06;
const PACE = 0.85; // window heights of scrolling per unit of length
const stop = (go: number, z: number, stay: number): Leg[] => [[go, z - 1 - DRIFT, "go"], [stay, z - 1 + DRIFT, "stay"]];
/** A short halt where a picture made of dots lines up (world.ts, gatherings). */
const gather = (go: number, z: number): Leg[] => [[go, z - 1.14, "go"], [0.3, z - 1.07, "stay"]];
const LEGS = ([
  [0.08, START, "pass"],
  ...stop(1, Z.club, 0.6),
  [1.4, Z.map - 1.18, "go"], [2.2, Z.map - 0.98, "pass"], [0.4, Z.map - 0.96, "stay"],
  ...gather(1.2, Z.football), ...stop(1.4, Z.split, 0.7),
  ...stop(1, Z.programs, 0.7),
  ...stop(1, Z.contact, 0.5),
  ...gather(0.7, Z.shirt), ...stop(1.4, Z.values, 0.7),
  ...stop(0.9, Z.mission, 0.7),
  ...gather(0.8, Z.crest), ...stop(1.3, Z.academy, 0.6),
  ...stop(0.9, Z.joining, 0.7),
  [1.2, 0, "go"], [0.5, 0, "stay"],
  ...stop(1.7, Z.soccer, 0.4),
  ...stop(1, Z.fc, 0.4),
  [1.4, Z.goal - 1, "go"], [0.25, Z.goal - 1, "stay"],
] as Leg[]).map(([length, to, kind]): Leg => [length * PACE, to, kind]);
/** Total scroll length, in window heights. */
export const LENGTH = LEGS.reduce((a, l) => a + l[0], 0);

/** Scroll position (window heights) to camera z and sideways sway (-1..1). */
export function ride(at: number): { z: number; sway: number } {
  let from: number = START, start = 0, side = 1;
  for (const [len, to, kind] of LEGS) {
    if (at < start + len) {
      const t = clamp01((at - start) / len);
      const e = kind === "go" ? t * 0.15 + 0.85 * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)) : t;
      return { z: from + (to - from) * e, sway: kind === "go" && from !== 0 && to !== 0 ? Math.sin(Math.PI * e) * side : 0 };
    }
    start += len; from = to;
    if (kind === "go") side = -side;
  }
  return { z: from, sway: 0 };
}

/** Scroll position (window heights) at which the camera first stands at z. */
export function scrollFor(z: number) {
  let lo = 0, hi = LENGTH;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ride(m).z < z) lo = m; else hi = m; }
  return hi;
}
