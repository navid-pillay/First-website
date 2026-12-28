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

// Where things stand along the path. The tour starts in the players' tunnel
// (z below 0); its lights white out the view, which clears on the hero at z 0,
// with the player and then the pitch beyond it.
export const START = -9;
export const Z = { start: START + 1, club: -5.2, tunnelEnd: -1.6, player: 2.4, pitch: 3.2, soccer: 7, fc: 12, locations: 16, goal: 24 };
export const SIGN_GAP = 1; // between pairs of location signs
const LAST_SIGNS = Z.locations + 3 * SIGN_GAP;

// The ride: [scroll length in window heights, camera z at its end, kind].
// "go" eases from stop to stop; "stay" barely drifts, so there is time to
// read; "pass" moves at an even speed (along the location signs).
type Leg = [length: number, to: number, kind: "go" | "stay" | "pass"];
const DRIFT = 0.07;
const LEGS: Leg[] = [
  [0.08, START, "pass"],
  [0.8, Z.club - 1 - DRIFT, "go"], [0.5, Z.club - 1 + DRIFT, "stay"],
  [1.4, 0, "go"], [0.5, 0, "stay"],
  [1.7, Z.soccer - 1 - DRIFT, "go"], [0.5, Z.soccer - 1 + DRIFT, "stay"],
  [1.1, Z.fc - 1 - DRIFT, "go"], [0.5, Z.fc - 1 + DRIFT, "stay"],
  [1, Z.locations - 1 - DRIFT, "go"], [0.3, Z.locations - 1 + DRIFT, "stay"], [1.5, LAST_SIGNS - 1, "pass"],
  [1.1, Z.goal - 1, "go"], [0.25, Z.goal - 1, "stay"],
];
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
