"use client";

import { useEffect, useRef } from "react";
import { camera, EYE, smooth, Z } from "@/components/tour/camera";

// The Power FC hero: the player photo printed as live halftone dots on paper.
// Black ink for the player (dot size follows the photo's tones), green rim
// light around his outline, and soft green light streaks behind him. Dots
// breathe a little, and swell like jelly under the cursor. Only dots that are
// already printed react: the player, his rim light, the light streaks and the
// small ink clusters by the floodlight photo. Bare paper stays still.
const LENS_RADIUS = 38; // px: how far from the cursor dots swell
const HOVER = 0.42; // how much dots swell under the cursor (1 = double size)
const PUSH = 3; // px: how far dots bulge outward from the cursor

// Spring tuning (per second). Low damping relative to stiffness = more wobble.
const DOT_STIFFNESS = 170; // each dot's size and position spring
const DOT_DAMPING = 9; // under-damped, so dots overshoot and wobble back
const LENS_STIFFNESS = 900; // the spot follows the cursor tightly...
const LENS_DAMPING = 48; // ...with only a touch of follow-through
const POP_STIFFNESS = 260; // the spot pops in and out with a little bounce
const POP_DAMPING = 14;

// Opening animation: once the photo has loaded, the player builds himself out
// of dots. They start bunched and scattered near his middle and burst out to
// their places, the inner ones first, with a little springy overshoot. In the
// hero's longer opening sequence this waits until `introAt`, and the ink
// clusters and light streaks fade in from `lateAt` (ms after the page opened).
const FORM_SPREAD = 0.5; // s between the first (central) and last (outer) dots
const FORM_JITTER = 0.3; // s of random extra delay per dot
const FORM_FLIGHT = 0.9; // s each dot takes to reach its place
const FORM_TOTAL = FORM_SPREAD + FORM_JITTER + FORM_FLIGHT;
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

// With `scrollAway`: the player stays in place, and as the page scrolls his
// dots gradually get smaller and fainter, until none are left once the page
// has scrolled SCROLL_GONE x the hero's height. The canvas also runs EXTEND x
// the hero's height, below the hero, and under the photo his shoulders carry
// on as dots that get smaller and sparser until they dissolve (over FADE x the
// hero's height), so he is never cut off on a flat line.
const SCROLL_GONE = 0.9;
const EXTEND = 1.5;
const FADE = 0.42;

// With `tour`: the camera flies through him. Every dot stands at its own depth,
// so he comes apart into a cloud that opens up around you; dots thin out as they
// get very close, so they never black out the view.
const CLOUD = 0.5; // how deep the cloud is, each way

// Black ink for the player, green for the stadium light streaks and his rim light.
const COLORS = ["#0d0f0e", "#5ad62a", "#42e202"];

// The player photo: greyscale with a transparent background (public/hero),
// in a 2000 x 1778 coordinate space. His head is centred at x 850, top at y 40.
const PHOTO = { src: "/hero/player-tone.webp", width: 2000, height: 1778, headX: 850, headTop: 40, shoulders: 1640 };

// Wide screens only: small clusters of ink dots in the collage, as fractions of
// the hero (left, top, width, height). Dots on an 11px grid fade out toward the
// edge of each cluster.
const CLUSTERS = [
  [0.29, 0.13, 0.12, 0.1],
  [0.23, 0.34, 0.08, 0.09],
  [0.35, 0.46, 0.1, 0.05],
];
const CLUSTER_SPACING = 11;
const CLUSTER_DOT = 1.8; // px radius at the cluster's centre
// Collage pieces that sit in front of the clusters (same units), so no cluster
// dot is drawn over them: the floodlight photo.
const COVERS = [[0.3, 0.19, 0.224, 0.285]];

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export default function HalftonePortrait({ className = "", introAt = 0, lateAt = 0, scrollAway = false, tour = false }: { className?: string; introAt?: number; lateAt?: number; scrollAway?: boolean; tour?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Dot spacing on screen: coarse like a printed poster on wide screens.
    let sp = 10;
    // h is the canvas's height; hh the hero's (they differ with scrollAway).
    let w = 0, h = 0, hh = 0, cols = 0, rows = 0, raf = 0, last = 0, visible = true;
    const pointer = { x: 0, y: 0, inside: false };
    // The spot under the cursor: a stiff spring on position (tiny follow-through),
    // velocity for squash and stretch, and a bouncy spring on its strength.
    const lens = { x: 0, y: 0, vx: 0, vy: 0, s: 0, vs: 0 };
    // Every dot is its own spring: extra size (g) and bulge offset (ox, oy).
    let g = new Float32Array(0), vg = new Float32Array(0);
    let ox = new Float32Array(0), oy = new Float32Array(0), vox = new Float32Array(0), voy = new Float32Array(0);
    // Every dot's resting position. The first cols * rows are the photo grid;
    // after them come the ink cluster dots, with their size in clusterR.
    let X = new Float32Array(0), Y = new Float32Array(0), clusterR = new Float32Array(0);
    let settled = true;
    // Forming the player from dots: 0 = waiting for the photo / introAt.
    let formStart = 0, formDone = reduce;
    // How the picture covers the canvas: scale, and offset so the player sits
    // to the right of the text on wide screens and in the middle on phones.
    let fit = { s: 1, x: 0, y: 0 };
    // Per dot: the photo's ink (0..1) and kind (0 ink, 2 rim light), rebuilt on resize.
    let baseK = new Float32Array(0), baseT = new Uint8Array(0);
    const photo = new Image();
    photo.decoding = "async";

    // Sample the photo onto the dot grid: draw it into a canvas with one pixel
    // per dot (the browser averages each dot's area), then read the tones.
    const sample = () => {
      baseK = new Float32Array(cols * rows);
      baseT = new Uint8Array(cols * rows);
      if (!photo.complete || !photo.naturalWidth) return;
      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const o = off.getContext("2d", { willReadFrequently: true });
      if (!o) return;
      o.imageSmoothingEnabled = true;
      o.imageSmoothingQuality = "high";
      o.drawImage(photo, fit.x / sp + 0.5, fit.y / sp + 0.5, (PHOTO.width * fit.s) / sp, (PHOTO.height * fit.s) / sp);
      const px = o.getImageData(0, 0, cols, rows).data;
      const alpha = new Float32Array(cols * rows);
      for (let i = 0; i < alpha.length; i++) {
        const a = px[i * 4 + 3] / 255;
        alpha[i] = a;
        if (a < 0.02) continue;
        const L = px[i * 4] / 255;
        // Lift the dark tones so his curls and shirt folds show as dot sizes.
        baseK[i] = a * Math.min(1, Math.max(0, 1.08 - Math.pow(L, 0.7) * 1.1));
      }
      // Below the photo (scrollAway only): his shoulders carry on downward,
      // borrowing the texture of the photo's last rows, with dots that shrink
      // and drop out until none are left.
      const photoEnd = Math.floor((fit.y + PHOTO.height * fit.s) / sp) - 1;
      if ((scrollAway || tour) && photoEnd > 8 && photoEnd < rows - 1) {
        const fadeRows = Math.max(6, Math.round((w < 860 ? 80 : hh * FADE) / sp));
        for (let r = photoEnd + 1; r < rows; r++) {
          const d = (r - photoEnd) / fadeRows;
          const src = photoEnd - ((r - photoEnd) % 8);
          for (let c = 0; c < cols; c++) {
            const i = r * cols + c, j = src * cols + c;
            alpha[i] = alpha[j];
            if (d >= 1 || alpha[j] < 0.02 || hash(c * 1.7, r * 2.3) < d * 0.85) continue;
            baseK[i] = baseK[j] * Math.pow(1 - d, 1.3) * (0.7 + 0.6 * noise(c * 0.21, r * 0.21));
          }
        }
      }
      // Rim light: a green line just inside the outline and a softer halo
      // outside (not along the photo's cropped bottom edge, or below it).
      const rimRows = scrollAway || tour ? Math.min(rows, photoEnd - 1) : rows;
      for (let r = 0; r < rimRows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          let near = 1, far = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const rr = r + dr, cc = c + dc;
              if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
              const v = alpha[rr * cols + cc];
              near = Math.min(near, v);
              far = Math.max(far, v);
            }
          }
          if (alpha[i] > 0.45 && near < 0.3) { baseT[i] = 2; baseK[i] = 0.72; }
          else if (alpha[i] <= 0.45 && far > 0.6) { baseT[i] = 2; baseK[i] = 0.42; }
        }
      }
    };

    // Soft diagonal streaks of green light behind the player, slowly drifting.
    const streak = (x: number, y: number, t: number) => {
      if ((w >= 860 && x < w * 0.4) || y > hh) return 0;
      const u = x * 0.87 - y * 0.5 + t * 14, v = x * 0.5 + y * 0.87;
      const n = noise(u * 0.0032, v * 0.016) * 0.75 + noise(u * 0.009, v * 0.04 + 50) * 0.25;
      const edge = w >= 860 ? Math.min(1, (x / w - 0.4) / 0.2) : 1;
      return Math.max(0, (n - 0.6) / 0.4) * edge;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      hh = scrollAway ? h / EXTEND : h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Bigger dots on very wide screens, so the picture looks the same there.
      sp = w < 860 ? 5 : 7 * Math.max(1, w / 1440);
      if (w < 860) {
        // Phones: the player fills the width, standing above the slogan.
        // On short screens he is a little smaller, so he still ends at the slogan.
        const slogan = canvas.closest("[data-hero]")?.querySelector("h1")?.offsetTop ?? Infinity;
        const sc = Math.min((w * 0.9) / PHOTO.shoulders, ((slogan - 16) * 0.98) / (PHOTO.height - PHOTO.headTop));
        fit = { s: sc, x: w * 0.5 - PHOTO.headX * sc, y: 16 - PHOTO.headTop * sc };
      } else {
        // Wide screens: a big player on the right, head near the top and
        // shoulders cropped by the bottom edge like a poster.
        const sc = Math.max(w * 0.000288, (hh * 0.9) / PHOTO.height);
        fit = { s: sc, x: w * 0.68 - PHOTO.headX * sc, y: hh * 0.12 - PHOTO.headTop * sc };
      }
      cols = Math.ceil(w / sp) + 1;
      rows = Math.ceil(h / sp) + 1;
      const cx: number[] = [], cy: number[] = [], cr: number[] = [];
      if (w >= 860) {
        for (const [l, t, cw, ch] of CLUSTERS) {
          const x0 = l * w, y0 = t * hh, bw = cw * w, bh = ch * hh;
          for (let y = CLUSTER_SPACING / 2; y < bh; y += CLUSTER_SPACING) {
            for (let x = CLUSTER_SPACING / 2; x < bw; x += CLUSTER_SPACING) {
              const px = x0 + x, py = y0 + y;
              if (COVERS.some(([a, b, c, d]) => px >= a * w && px <= (a + c) * w && py >= b * hh && py <= (b + d) * hh)) continue;
              // Elliptical fade: full size to 30% of the way out, gone by 75%.
              const e = Math.hypot(x / bw - 0.5, y / bh - 0.5) * Math.SQRT2;
              const a = Math.min(1, Math.max(0, (0.75 - e) / 0.45));
              if (a < 0.08) continue;
              cx.push(px); cy.push(py); cr.push(CLUSTER_DOT * Math.sqrt(a));
            }
          }
        }
      }
      const grid = cols * rows;
      const n = grid + cr.length;
      X = new Float32Array(n); Y = new Float32Array(n);
      for (let i = 0; i < grid; i++) { const r = (i / cols) | 0; X[i] = (i - r * cols) * sp; Y[i] = r * sp; }
      X.set(cx, grid); Y.set(cy, grid);
      clusterR = Float32Array.from(cr);
      g = new Float32Array(n); vg = new Float32Array(n);
      ox = new Float32Array(n); oy = new Float32Array(n); vox = new Float32Array(n); voy = new Float32Array(n);
      sample();
    };

    // Advance every spring by dt seconds (semi-implicit Euler).
    const step = (dt: number) => {
      const ax = (pointer.x - lens.x) * LENS_STIFFNESS - lens.vx * LENS_DAMPING;
      const ay = (pointer.y - lens.y) * LENS_STIFFNESS - lens.vy * LENS_DAMPING;
      lens.vx += ax * dt; lens.vy += ay * dt;
      lens.x += lens.vx * dt; lens.y += lens.vy * dt;
      lens.vs += ((pointer.inside ? 1 : 0) - lens.s) * POP_STIFFNESS * dt - lens.vs * POP_DAMPING * dt;
      lens.s = Math.max(0, lens.s + lens.vs * dt);

      // Squash and stretch: the spot stretches along the direction of travel
      // and narrows across it, keeping roughly the same area.
      const speed = Math.hypot(lens.vx, lens.vy);
      const stretch = Math.min(0.7, speed / 1800);
      const ux = speed > 1 ? lens.vx / speed : 1, uy = speed > 1 ? lens.vy / speed : 0;
      const along = LENS_RADIUS * (1 + stretch), across = LENS_RADIUS / (1 + stretch * 0.6);
      const reach = along * 2.2;
      const strength = Math.min(1.25, lens.s) * HOVER;

      let energy = Math.abs(lens.vs) + Math.abs(lens.s - (pointer.inside ? 1 : 0)) + speed * 0.01;
      for (let i = 0, n = g.length; i < n; i++) {
        let tg = 0, tx = 0, ty = 0;
        const dx = X[i] - lens.x, dy = Y[i] - lens.y;
        if (strength > 0.001 && Math.abs(dx) <= reach && Math.abs(dy) <= reach) {
          const pa = (dx * ux + dy * uy) / along, pc = (-dx * uy + dy * ux) / across;
          const f = Math.exp(-(pa * pa + pc * pc));
          tg = f * strength;
          // Bulge outward, strongest on the spot's edge, zero at its centre.
          const d = Math.hypot(dx, dy) || 1;
          const push = PUSH * strength * f * Math.min(1, d / LENS_RADIUS);
          tx = (dx / d) * push; ty = (dy / d) * push;
        } else if (g[i] === 0 && vg[i] === 0 && ox[i] === 0 && oy[i] === 0) {
          continue; // at rest and far from the cursor
        }
        vg[i] += ((tg - g[i]) * DOT_STIFFNESS - vg[i] * DOT_DAMPING) * dt;
        g[i] += vg[i] * dt;
        vox[i] += ((tx - ox[i]) * DOT_STIFFNESS - vox[i] * DOT_DAMPING) * dt;
        voy[i] += ((ty - oy[i]) * DOT_STIFFNESS - voy[i] * DOT_DAMPING) * dt;
        ox[i] += vox[i] * dt; oy[i] += voy[i] * dt;
        const e = Math.abs(vg[i]) + Math.abs(g[i] - tg) + Math.abs(vox[i]) + Math.abs(voy[i]) * 0.1;
        if (tg === 0 && e < 0.002 && Math.abs(ox[i]) < 0.02 && Math.abs(oy[i]) < 0.02) {
          g[i] = vg[i] = ox[i] = oy[i] = vox[i] = voy[i] = 0; // snap to rest
        } else {
          energy += e;
        }
      }
      settled = !pointer.inside && energy < 0.01;
    };

    // A dot's size: its printed size rb, plus the cursor swell. The swell is
    // scaled by how big the dot already is, so bare paper never grows dots
    // and the faint dots at the edge of a cluster or streak only swell a little.
    // Scrolling away: how far through (0..1), and each dot's share of size
    // left. Dots shrink gradually, a little unevenly (a fixed random amount
    // per dot), and all are gone at the end.
    let scrollP = 0, scrollY = -1, cam = 0;
    const followScroll = () => {
      if (tour) {
        const z = Math.max(0, camera.z), moved = z !== cam;
        cam = z;
        return moved;
      }
      if (!scrollAway) return false;
      const y = Math.max(0, window.scrollY);
      if (y === scrollY) return false;
      scrollY = y;
      scrollP = Math.min(1, y / (hh * SCROLL_GONE || 1));
      return true;
    };
    const left = (x: number, y: number) =>
      scrollP === 0 ? 1 : Math.min(1, Math.max(0, (1 - scrollP) * 1.3 - hash(x * 0.37, y * 0.29) * 0.3));

    const dotRadius = (rb: number, grow: number, max: number) =>
      rb < 0.35 ? 0 : Math.min(max * 1.2, rb + max * 1.1 * grow * Math.min(1, rb / (max * 0.25)));

    const dot = (x: number, y: number, radius: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    // The tour: where a dot at depth D has got to on screen, and its size.
    const fly = { x: 0, y: 0, s: 1 };
    const flyTo = (x: number, y: number, D: number) => {
      const d = D - cam;
      if (d < 0.14) return false;
      const s = D / d;
      fly.x = w / 2 + (x - w / 2) * s - camera.heroX / d;
      fly.y = hh * EYE + (y - hh * EYE) * s;
      fly.s = s * smooth(0.14, 0.75, d);
      return fly.x > -40 && fly.y > -40 && fly.x < w + 40 && fly.y < h + 40;
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      if (cam > Z.player + CLOUD) return;
      const max = sp * 0.5;
      // Ink clusters and light streaks fade in during the opening sequence.
      const late = reduce || !lateAt ? 1 : Math.min(1, Math.max(0, (performance.now() - lateAt) / 700));
      // Fainter as the page scrolls away.
      const fade = 1 - scrollP * 0.75;
      ctx.globalAlpha = late * fade;
      // The ink clusters first, as they sit behind the player.
      const grid = cols * rows;
      for (let j = 0; j < clusterR.length; j++) {
        const i = grid + j;
        const rb = left(X[i], Y[i]) * clusterR[j] * (0.93 + 0.14 * noise(X[i] * 0.013 + t * 0.35, Y[i] * 0.013 - t * 0.2));
        const radius = dotRadius(rb, g[i], max);
        if (radius <= 0) continue;
        if (cam === 0) dot(X[i] + ox[i], Y[i] + oy[i], radius, COLORS[0]);
        else if (flyTo(X[i] + ox[i], Y[i] + oy[i], 2.3)) dot(fly.x, fly.y, radius * fly.s, COLORS[0]);
      }
      ctx.globalAlpha = fade;
      // Seconds into forming the player (-1 = not started), and his middle.
      const fsec = formDone ? Infinity : formStart ? (performance.now() - formStart) / 1000 : -1;
      if (fsec > FORM_TOTAL) formDone = true;
      const CX = fit.x + PHOTO.headX * fit.s, CY = fit.y + PHOTO.height * fit.s * 0.45, span = PHOTO.height * fit.s * 0.7;
      for (let r = 0; r < rows; r++) {
        const y = r * sp;
        for (let c = 0; c < cols; c++) {
          const x = c * sp;
          const i = r * cols + c;
          // The photo's dot here (or a light streak behind him), breathing slightly.
          let k = baseK[i], type = baseT[i];
          let px = x, py = y, form = 1;
          if (!formDone && (k > 0 || type === 2)) {
            if (fsec < 0) continue;
            const delay = Math.min(1, Math.hypot(x - CX, y - CY) / span) * FORM_SPREAD + hash(c * 1.3 + 7, r * 0.7) * FORM_JITTER;
            const e = Math.min(1, (fsec - delay) / FORM_FLIGHT);
            if (e <= 0) continue;
            // From a scattered spot near his middle out to its place.
            const ang = hash(c * 2.1, r * 1.7 + 3) * Math.PI * 2, jit = 25 + hash(c + 11, r * 3.1) * 70;
            const sx = CX + (x - CX) * 0.1 + Math.cos(ang) * jit, sy = CY + (y - CY) * 0.1 + Math.sin(ang) * jit;
            const ee = easeOutBack(e);
            px = sx + (x - sx) * ee; py = sy + (y - sy) * ee;
            form = Math.min(1, e * 1.6);
          }
          if (k < 0.04 && type === 0) {
            const sk = streak(x, y, t);
            if (sk > 0) { k = sk * 0.8 * late; type = 1; }
          }
          if (k > 0) k *= 0.93 + 0.14 * noise(c * 0.09 + t * 0.35, r * 0.09 - t * 0.2);
          const grow = g[i];
          const radius = dotRadius(max * k * left(x, y) * form, grow, max);
          if (radius === 0) continue;
          // Dots keep their own colour as they swell.
          if (cam === 0) dot(px + ox[i], py + oy[i], radius, COLORS[type]);
          else if (flyTo(px + ox[i], py + oy[i], Z.player + (hash(c * 0.71, r * 1.9) - 0.5) * 2 * CLOUD) && fly.s > 0.05) dot(fly.x, fly.y, radius * fly.s, COLORS[type]);
        }
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // ~30fps is plenty for the slow drift; run every frame while springs
      // move or the page scrolls.
      const scrolled = followScroll();
      if (!visible || (!scrolled && now - last < (settled && formDone ? 33 : 0))) return;
      let dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      dt = Math.min(dt, 1 / 20);
      if (!settled || pointer.inside) {
        // Small fixed sub-steps keep the springs stable at any frame rate.
        const steps = Math.ceil(dt / (1 / 120));
        for (let s = 0; s < steps; s++) step(dt / steps);
      }
      draw(now / 1000);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const inside = e.pointerType === "mouse" && x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      if (inside && !pointer.inside && lens.s < 0.05) { lens.x = x; lens.y = y; lens.vx = lens.vy = 0; }
      pointer.inside = inside;
      pointer.x = x;
      pointer.y = y;
      if (inside) settled = false;
    };
    const onLeave = () => { pointer.inside = false; };

    const reveal = () => {
      canvas.style.opacity = "1";
      if (!formDone) formStart = Math.max(performance.now(), introAt);
    };
    photo.onload = () => { sample(); draw(last / 1000); reveal(); };
    photo.onerror = reveal;
    photo.src = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${PHOTO.src}`;
    resize();
    draw(0);
    const ro = new ResizeObserver(() => { resize(); draw(last / 1000); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    if (!reduce) {
      raf = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      window.addEventListener("blur", onLeave);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
      ro.disconnect();
      io.disconnect();
    };
  }, [introAt, lateAt, scrollAway, tour]);

  // Hidden until the photo is ready, then revealed by the opening animation.
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ opacity: 0, height: `${(scrollAway ? EXTEND : 1) * 100}%` }}
      className={`absolute inset-x-0 top-0 w-full ${className}`}
    />
  );
}
