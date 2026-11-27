"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Blobs, { type Dot } from "@/components/heroes/Blobs";
import DotCluster from "@/components/heroes/DotCluster";
import { at, Sparkle } from "@/components/heroes/FcHeroArt";
import HalftonePhoto from "@/components/heroes/HalftonePhoto";

// The draft's interactive pitch (a demo): a football pitch drawn as ink lines
// on the poster paper, seen in perspective, split into areas where the
// programs happen. Each area has a pulsing green jelly marker; hovering an
// area tints it green, and choosing one glides the view in towards it and
// opens a short description with a link. Works with the keyboard (markers
// are buttons, Esc closes) and has a plain list underneath.

// The drawing's size; everything is placed in these units.
const VW = 1440, VH = 600;

/** Pitch coordinates (u along the length 0..1, v from far 0 to near 1) to the drawing. */
function project(u: number, v: number): [number, number] {
  const z = 1 + (1 - v) * 1.4; // depth: 1 near, 2.4 far
  return [VW / 2 + ((u - 0.5) * 1300) / z, -308 + 878 / z]; // far edge y≈58, near y≈570
}
const depth = (v: number) => 1 / (1 + (1 - v) * 1.4); // 1 near, ~0.42 far

/** A path through pitch coordinates, projected. */
function path(points: [number, number][], close = false) {
  return points.map(([u, v], i) => `${i ? "L" : "M"}${project(u, v).map((n) => n.toFixed(1)).join(",")}`).join(" ") + (close ? " Z" : "");
}
/** An arc on the pitch (an ellipse once projected), as a path. rx/ry in pitch units. */
function arc(cu: number, cv: number, ru: number, rv: number, a0: number, a1: number) {
  const pts: [number, number][] = [];
  for (let k = 0; k <= 48; k++) {
    const a = a0 + ((a1 - a0) * k) / 48;
    pts.push([cu + Math.cos(a) * ru, cv + Math.sin(a) * rv]);
  }
  return path(pts);
}

type Zone = {
  id: string;
  index: string;
  title: string;
  caption: string;
  body: string;
  href: string;
  cta: string;
  area: [number, number, number, number]; // u0, v0, u1, v1
  photo?: "kids";
};

const ZONES: Zone[] = [
  { id: "schools", index: "01", title: "Soccer Schools", caption: "Power Soccer Inc. · Year-round", area: [0.04, 0.5, 0.33, 0.97], photo: "kids", href: "/draft/power-soccer/", cta: "Power Soccer Inc.",
    body: "Our youngest players learn the game with a ball at their feet in every drill. Small groups, lots of game play, and the confidence to try things." },
  { id: "camps", index: "02", title: "Summer Camps", caption: "Power Soccer Inc. · Summer", area: [0.04, 0.04, 0.33, 0.46], href: "/draft/power-soccer/", cta: "Power Soccer Inc.",
    body: "Days full of soccer through the summer, across Toronto and the GTA: skills, games and new friends on every team." },
  { id: "academy", index: "03", title: "Boys Academy", caption: "Power FC · U8–U18", area: [0.38, 0.22, 0.62, 0.8], href: "/draft/power-fc/", cta: "Power FC",
    body: "The high performance academy: age-group squads training for the Power FC crest from January to November, with detailed Player Profiles." },
  { id: "girls", index: "04", title: "Girls Academy", caption: "Power FC · U8–U14", area: [0.66, 0.04, 0.85, 0.46], href: "/draft/power-fc/", cta: "Power FC",
    body: "Power FC's girls squads, U8 through U14: the same academy coaching and pathway, in a team that grows together." },
  { id: "training", index: "05", title: "Team & Private Training", caption: "Power Soccer Inc. · All ages", area: [0.66, 0.5, 0.85, 0.97], href: "/draft/power-soccer/", cta: "Power Soccer Inc.",
    body: "Sessions built around a whole team or a single player, focused on what they want to improve next." },
  { id: "assessment", index: "06", title: "Assessments", caption: "Power FC · Join the academy", area: [0.88, 0.2, 0.99, 0.8], href: "/draft/power-fc/", cta: "Power FC",
    body: "Every academy player joins through a player evaluation. Come and train with us, and the coaches will find the right squad for you." },
];

const zoneCentre = (z: Zone) => project((z.area[0] + z.area[2]) / 2, (z.area[1] + z.area[3]) / 2);
const zonePoly = (z: Zone) => path([[z.area[0], z.area[1]], [z.area[2], z.area[1]], [z.area[2], z.area[3]], [z.area[0], z.area[3]]], true);
const pct = (x: number, total: number) => `${((x / total) * 100).toFixed(3)}%`;

const MARKER: Dot[] = [[150, 150, 80], [238, 108, 44], [80, 222, 38], [236, 230, 28], [60, 70, 14]];
const mono = "font-mono text-[0.68rem] font-semibold uppercase leading-[1.5] tracking-[0.14em]";

export default function PitchExplorer() {
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const zone = ZONES.find((z) => z.id === active) ?? null;
  const close = useCallback(() => setActive(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  // Glide in: centre the chosen area (a little left of middle, to leave room for the card) and zoom.
  let view = "translate(0px, 0px) scale(1)";
  if (zone) {
    const [cx, cy] = zoneCentre(zone);
    const s = 1.55;
    view = `translate(${pct(VW * 0.38 - cx * s, VW)}, ${pct(VH * 0.5 - cy * s, VH)}) scale(${s})`;
  }

  const ink = "#0d0f0e", green = "#42e202";
  const lines = [
    path([[0, 0], [1, 0], [1, 1], [0, 1]], true), // touchlines and goal lines
    path([[0.5, 0], [0.5, 1]]), // halfway line
    arc(0.5, 0.5, 0.085, 0.16, 0, Math.PI * 2), // centre circle
    path([[0, 0.22], [0.15, 0.22], [0.15, 0.78], [0, 0.78]]), // penalty areas
    path([[1, 0.22], [0.85, 0.22], [0.85, 0.78], [1, 0.78]]),
    path([[0, 0.37], [0.05, 0.37], [0.05, 0.63], [0, 0.63]]), // goal areas
    path([[1, 0.37], [0.95, 0.37], [0.95, 0.63], [1, 0.63]]),
    arc(0.105, 0.5, 0.085, 0.16, -0.95, 0.95), // penalty arcs
    arc(0.895, 0.5, 0.085, 0.16, Math.PI - 0.95, Math.PI + 0.95),
    arc(0, 0, 0.012, 0.022, 0, Math.PI / 2), arc(1, 0, 0.012, 0.022, Math.PI / 2, Math.PI), // corner arcs
    arc(1, 1, 0.012, 0.022, Math.PI, Math.PI * 1.5), arc(0, 1, 0.012, 0.022, Math.PI * 1.5, Math.PI * 2),
  ];
  // Mowing stripes across the pitch.
  const stripes = Array.from({ length: 12 }, (_, i) => i).filter((i) => i % 2 === 0).map((i) => path([[i / 12, 0], [(i + 1) / 12, 0], [(i + 1) / 12, 1], [i / 12, 1]], true));

  return (
    <section className="hero-intro relative overflow-hidden bg-paper">
      <div className="relative mx-auto w-full max-w-[1440px] px-[6%] pt-6 max-sm:px-4">
        {/* Ruled caption band, as on the other pages */}
        <span aria-hidden="true" style={at(0.15)} className="intro-x block h-px w-full bg-ink" />
        <div style={at(1.2)} className={`intro-in grid grid-cols-4 gap-6 pt-2.5 text-ink ${mono} max-[860px]:grid-cols-2`}>
          <span>The pitch<br /><span className="text-ink/55">Interactive demo</span></span>
          <span>Power Soccer Inc.<br /><span className="text-ink/55">Schools · Camps · Training</span></span>
          <span className="max-[860px]:hidden">Power FC<br /><span className="text-ink/55">Boys &amp; girls academies</span></span>
          <span className="text-right max-[860px]:hidden">Toronto, ON<br /><span className="text-ink/55">Choose an area</span></span>
        </div>
        <div className="relative mt-5 pl-[3.2rem] max-sm:pl-0">
          <span aria-hidden="true" style={at(1.3)} className={`intro-in absolute top-[0.6em] left-0 ${mono} text-ink/60 max-sm:hidden`}>01</span>
          <h1 style={at(1.3)} className="intro-in m-0 text-[clamp(2rem,4.2vw,3.8rem)] uppercase leading-[0.98] tracking-[-0.01em]">
            <span className="block origin-left -skew-x-[10deg]">Explore the pitch.</span>
          </h1>
          <p style={at(1.45)} className={`intro-in m-0 mt-3 ${mono} text-ink/60`}>Tap a green marker to see what happens there</p>
        </div>
      </div>

      {/* The pitch */}
      <div className="relative mx-auto mt-2 w-full max-w-[1440px] overflow-hidden">
        <div className="relative w-full" style={{ aspectRatio: `${VW} / ${VH}` }}>
          <div className="absolute inset-0 origin-top-left transition-transform duration-900 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none" style={{ transform: view }}>
            <svg viewBox={`0 0 ${VW} ${VH}`} className="absolute inset-0 h-full w-full" fill="none" aria-hidden="true">
              <g style={at(0.4)} className="intro-in">
                {stripes.map((d, i) => <path key={i} d={d} fill={ink} opacity="0.022" />)}
              </g>
              {/* Area tints: green while hovered or chosen */}
              {ZONES.map((z) => (
                <path key={z.id} d={zonePoly(z)} fill={green} className="mix-blend-multiply transition-opacity duration-300" opacity={active === z.id ? 0.3 : hover === z.id ? 0.18 : 0} />
              ))}
              {lines.map((d, i) => (
                <path key={i} d={d} className="intro-trace" style={at(0.3 + i * 0.06)} pathLength={1} stroke={i === 2 ? green : ink} strokeWidth={i === 2 ? 2.6 : 1.5} opacity={i === 2 ? 1 : 0.8} />
              ))}
              {/* Goals */}
              <path d={path([[0, 0.44], [-0.018, 0.44], [-0.018, 0.56], [0, 0.56]])} stroke={ink} strokeWidth="2" className="intro-trace" style={at(1.1)} pathLength={1} />
              <path d={path([[1, 0.44], [1.018, 0.44], [1.018, 0.56], [1, 0.56]])} stroke={ink} strokeWidth="2" className="intro-trace" style={at(1.15)} pathLength={1} />
            </svg>

            {/* Halftone texture patches on the grass (placeholders for team photos) */}
            <DotCluster style={{ left: "40%", top: "24%", width: "9%", height: "13%", ...at(1.6) }} className="intro-in absolute" />
            <DotCluster style={{ left: "70%", top: "14%", width: "8%", height: "9%", ...at(1.7) }} className="intro-in absolute" />
            <DotCluster style={{ left: "71%", top: "66%", width: "11%", height: "12%", ...at(1.75) }} className="intro-in absolute" />
            <DotCluster style={{ left: "16%", top: "18%", width: "8%", height: "8%", ...at(1.8) }} className="intro-in absolute" />

            {/* The children, standing in the Soccer Schools area */}
            {ZONES.filter((z) => z.photo).map((z) => {
              const [x, y] = project((z.area[0] + z.area[2]) / 2, z.area[3] - 0.08);
              const w = 560 * depth(z.area[3] - 0.08);
              return (
                <div key={z.id} className="pointer-events-none absolute" style={{ left: pct(x - w / 2, VW), top: pct(y - w * (905 / 1600), VH), width: pct(w, VW) }}>
                  <HalftonePhoto src="/draft/kids-tone.webp" width={1600} height={905} spacing={3} introAt={1500} interactive={false} className="w-full mix-blend-multiply" />
                </div>
              );
            })}

            <Sparkle style={at(2)} className="intro-pop absolute top-[2%] left-[58%] w-[1.6%] min-w-3 text-ink" />

            {/* Markers */}
            {ZONES.map((z, i) => {
              const [x, y] = zoneCentre(z);
              const s = depth((z.area[1] + z.area[3]) / 2);
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-label={`${z.title}: ${z.caption}`}
                  aria-expanded={active === z.id}
                  onClick={() => setActive(active === z.id ? null : z.id)}
                  onPointerEnter={() => setHover(z.id)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(z.id)}
                  onBlur={() => setHover(null)}
                  style={{ left: pct(x, VW), top: pct(y, VH), width: `${(4.4 * (0.6 + 0.4 * s)).toFixed(2)}%`, ...at(2 + i * 0.1) }}
                  className="intro-pop group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none"
                >
                  <span aria-hidden="true" className="pitch-pulse absolute inset-[18%] rounded-full border-2 border-green" />
                  <Blobs viewBox="0 0 300 300" dots={MARKER} trails={["150,150 238,108", "150,150 80,222"]} width={40} className="relative block w-full mix-blend-multiply transition-transform duration-300 group-hover:scale-125 group-focus-visible:scale-125" />
                  <span aria-hidden="true" className={`${mono} absolute top-full left-1/2 mt-1 -translate-x-1/2 whitespace-nowrap rounded-sm bg-paper/85 px-1.5 text-ink max-sm:hidden`}>
                    {z.index} · {z.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* The chosen area's card */}
        <aside
          aria-live="polite"
          className={`absolute top-1/2 right-[4%] w-[min(360px,34%)] -translate-y-1/2 border border-ink bg-paper/95 p-6 shadow-[8px_10px_0_rgba(13,15,14,0.9)] backdrop-blur-sm transition-[opacity,translate] duration-500 max-[860px]:static max-[860px]:mx-4 max-[860px]:mt-4 max-[860px]:w-auto max-[860px]:translate-y-0 ${zone ? "opacity-100" : "pointer-events-none translate-x-6 opacity-0 max-[860px]:hidden"}`}
        >
          {zone && (
            <>
              <span aria-hidden="true" className="absolute top-0 right-0 h-1.5 w-14 bg-green" />
              <p className={`m-0 ${mono} text-ink/60`}>[{zone.index}] {zone.caption}</p>
              <h2 className="mt-2 mb-3 origin-left -skew-x-[10deg] text-[1.7rem] uppercase leading-none">{zone.title}</h2>
              <p className="m-0 text-[0.95rem] leading-relaxed text-ink/80">{zone.body}</p>
              <div className="mt-5 flex items-center justify-between gap-4">
                <Link href={zone.href} className={`inline-flex min-h-11 items-center border-2 border-ink bg-ink px-4 ${mono} text-[0.75rem] text-white no-underline transition-colors hover:bg-green hover:text-ink`}>
                  {zone.cta} &rarr;
                </Link>
                <button type="button" onClick={close} className={`min-h-11 cursor-pointer border-0 bg-transparent ${mono} text-ink/70 underline decoration-green decoration-2 underline-offset-4`}>
                  Back to the pitch
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* The same areas as a plain list */}
      <div className="relative mx-auto w-full max-w-[1440px] px-[6%] pt-10 pb-16 max-sm:px-4">
        <p className={`m-0 flex items-center gap-4 ${mono} text-ink/60`}>
          <span className="h-px flex-1 bg-ink/30" />All areas<span className="h-px flex-1 bg-ink/30" />
        </p>
        <ul className="m-0 mt-6 grid list-none grid-cols-3 gap-x-8 gap-y-4 p-0 max-[860px]:grid-cols-2 max-sm:grid-cols-1">
          {ZONES.map((z) => (
            <li key={z.id}>
              <button
                type="button"
                onClick={() => { setActive(z.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className="group flex w-full cursor-pointer items-start gap-3 border-0 border-t border-ink/30 bg-transparent pt-3 text-left text-ink"
              >
                <span className={`${mono} text-ink/60`}>{z.index}</span>
                <span>
                  <span className="block font-display text-[1.05rem] uppercase leading-tight group-hover:underline group-hover:decoration-green group-hover:decoration-2">{z.title}</span>
                  <span className={`block ${mono} text-ink/55`}>{z.caption}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
