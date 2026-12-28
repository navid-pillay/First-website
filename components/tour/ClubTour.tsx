"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import DraftChoice from "@/components/DraftChoice";
import DraftInfo from "@/components/DraftInfo";
import FcCrest from "@/components/FcCrest";
import Blobs from "@/components/heroes/Blobs";
import PowerFcHero, { ScrollPrompt } from "@/components/heroes/PowerFcHero";
import { SPLATS } from "@/components/heroes/slime";
import ScrollBounce from "@/components/ScrollBounce";
import { LOCATIONS, type Location } from "@/lib/locations";
import { CONTACT } from "@/lib/site";
import { camera, clamp01, EYE, LENGTH, ride, scrollFor, SIGN_GAP, smooth, START, Z } from "./camera";
import { createWorld } from "./world";

// The draft's home: a tour of the club. The page doesn't move down as you
// scroll; the window stays put and you travel forward into it. It opens in the
// players' tunnel, whose lights blind you and clear on the hero, then goes
// through the halftone player and out onto the pitch, past the two programs and the locations, and ends in the goal with
// the contact details. The drawn world is one canvas (world.ts); the words are
// ordinary page elements scaled as if they stood in it, so they stay sharp,
// clickable and readable by screen readers. The path is in camera.ts.
//
// Visitors who ask for reduced motion get the same content as a normal page.

const mono = "font-mono text-[0.72rem] font-semibold uppercase leading-[1.5] tracking-[0.14em]";
const button = `pointer-events-auto inline-flex min-h-11 w-fit items-center border-2 border-ink bg-ink px-5 ${mono} text-white no-underline transition-colors hover:bg-green hover:text-ink focus-visible:bg-green focus-visible:text-ink`;
const title = "m-0 origin-left -skew-x-[10deg] font-display text-[clamp(2.1rem,min(6vw,10svh),6.4rem)] font-normal uppercase leading-[0.98] tracking-[-0.01em]";

const STOPS: { id: string; name: string; z: number }[] = [
  { id: "about", name: "The club", z: Z.club },
  { id: "power-soccer", name: "Power Soccer", z: Z.soccer },
  { id: "power-fc", name: "Power FC", z: Z.fc },
  { id: "locations", name: "Locations", z: Z.locations },
  { id: "contact", name: "Contact", z: Z.goal },
];

const SIGNS = LOCATIONS.filter((l) => l.type === "Program Location");
const mapHref = (l: Location) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address || `${l.name}, Toronto, ON`)}`;

/** Something standing in the world at z, laid out over the whole stage as it looks from one unit away. */
function Stand({ z, far = 3.4, children }: { z: number; /** distance at which it starts to appear */ far?: number; children: ReactNode }) {
  return (
    <div data-stand={z} data-far={far} style={{ zIndex: Math.round(400 - z * 10), opacity: 0, transformOrigin: `50% ${EYE * 100}%` }} className="pointer-events-none absolute inset-0">
      {children}
    </div>
  );
}

function Tour() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sectionRef.current, stage = stageRef.current, canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const world = createWorld(canvas);
    const hero = stage.querySelector<HTMLElement>("[data-hero]")!;
    const stands = Array.from(stage.querySelectorAll<HTMLElement>("[data-stand]")).map((el) => ({ el, z: Number(el.dataset.stand), far: Number(el.dataset.far) }));
    // The hero's pieces, each at its own depth, and where each one's scaling
    // centre sits from the vanishing point.
    const pieces = Array.from(hero.querySelectorAll<HTMLElement>("[data-depth]")).map((el) => ({ el, depth: Number(el.dataset.depth), x: 0, y: 0 }));
    let w = 0, h = 0, raf = 0, last = 0, still = 0, label = -1;
    // The cursor leans the view a little once the tour is under way.
    let lean = 0, leanTo = 0;
    camera.z = START;
    camera.x = camera.heroX = camera.speed = 0;

    const measure = () => {
      w = stage.clientWidth; h = stage.clientHeight;
      for (const p of pieces) {
        let x = p.el.offsetWidth / 2, y = p.el.offsetHeight / 2;
        for (let e: HTMLElement | null = p.el; e && e !== stage; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
        p.x = x - w / 2; p.y = y - h * EYE;
      }
      world?.resize();
      still = 0;
    };

    const target = () => {
      const room = section.offsetHeight - stage.offsetHeight;
      const at = clamp01((stage.getBoundingClientRect().top - section.getBoundingClientRect().top) / room) * LENGTH;
      return { at, ...ride(at) };
    };

    const place = () => {
      // Blinding light at the tunnel's mouth, clearing on the hero.
      if (lightRef.current) lightRef.current.style.opacity = (smooth(-3.6, -1.9, camera.z) * (1 - smooth(-1.1, -0.04, camera.z))).toFixed(3);
      document.documentElement.toggleAttribute("data-tunnel", camera.z < -2.4);
      hero.style.visibility = camera.z > 3.2 || camera.z < -1.5 ? "hidden" : "";
      const c = Math.max(0, camera.z);
      if (c <= 3.4) for (const p of pieces) {
        const d = p.depth - c;
        if (d < 0.1) { p.el.style.opacity = "0"; continue; }
        const s = p.depth / d;
        p.el.style.scale = c === 0 ? "" : s.toFixed(4);
        p.el.style.translate = c === 0 ? "" : `${(p.x * (s - 1) - camera.heroX / d).toFixed(1)}px ${(p.y * (s - 1)).toFixed(1)}px`;
        p.el.style.opacity = c === 0 ? "" : smooth(0.12, 0.45, d / p.depth).toFixed(3);
      }
      for (const { el, z, far } of stands) {
        const d = z - camera.z;
        const show = d < 0.3 || d > far ? 0 : smooth(0.35, 0.72, d) * (1 - smooth(far * 0.65, far, d));
        el.style.opacity = show.toFixed(3);
        // Links only work while they can be seen.
        el.toggleAttribute("data-live", show > 0.5);
        if (show > 0) el.style.transform = `translateX(${(-camera.x / d).toFixed(1)}px) scale(${(1 / d).toFixed(4)})`;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 20, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      const { at, z, sway } = target();
      lean += (leanTo - lean) * Math.min(1, dt * 4);
      const before = camera.z;
      camera.z += (z - camera.z) * (1 - Math.exp(-dt * 9));
      if (Math.abs(z - camera.z) < 0.0005) camera.z = z;
      const c = camera.z;
      // Steer into the player (he stands right of the middle on wide screens),
      // then sway gently from stop to stop.
      const steer = w >= 860 ? 0.43 * w * smooth(0, 1.9, c) * (1 - smooth(2.6, 4.2, c)) : 0;
      const x = sway * 0.1 * w + lean * 0.03 * w * (smooth(1, 3, c) + 1 - smooth(-4, -2, c));
      const moved = Math.abs(c - before) > 1e-5 || Math.abs(x - camera.x) > 0.02;
      camera.x = x;
      camera.heroX = c > 0 ? x + steer : 0;
      camera.speed += (Math.abs(c - before) / dt - camera.speed) * 0.12;
      if (barRef.current) barRef.current.style.transform = `scaleX(${(at / LENGTH).toFixed(4)})`;
      // Nothing to redraw once everything has come to rest (the ball needs a second to settle).
      if (!moved && camera.speed < 0.004) { if (still > 70) return; still++; } else still = 0;
      place();
      world?.draw();
      let i = 0;
      while (i < STOPS.length - 1 && c > (STOPS[i].z + STOPS[i + 1].z) / 2 - 1) i++;
      if (labelRef.current && i !== label) { label = i; labelRef.current.textContent = `0${i + 1} / 0${STOPS.length} ${STOPS[i].name}`; }
      labelRef.current?.parentElement?.toggleAttribute("data-on", c > 1.6 || (c < -2.6 && c > START + 0.6));
    };

    const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") leanTo = (e.clientX / window.innerWidth) * 2 - 1; };
    // Tabbing to a link that is further along takes you there.
    const onFocus = (e: FocusEvent) => {
      const stand = (e.target as HTMLElement).closest<HTMLElement>("[data-stand]");
      if (!stand || !(e.target as HTMLElement).matches(":focus-visible")) return;
      const room = section.offsetHeight - stage.offsetHeight;
      window.scrollTo(0, (scrollFor(Number(stand.dataset.stand) - 1) / LENGTH) * room);
    };

    measure();
    raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    document.fonts?.ready.then(measure);
    // The players' photo and blobs arrive after the first draw.
    const late = window.setInterval(() => { still = 0; }, 1000);
    window.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.clearInterval(late);
      window.removeEventListener("pointermove", onMove);
      stage.removeEventListener("focusin", onFocus);
      document.documentElement.removeAttribute("data-tunnel");
      camera.z = camera.x = camera.heroX = 0;
    };
  }, []);

  return (
    <section ref={sectionRef} className="club-tour relative" style={{ height: `calc(${(LENGTH + 1) * 100}svh)` }}>
      {/* Where the navigation bar's links land: each stop's place in the scroll */}
      {STOPS.map((s) => (
        <span key={s.id} id={s.id} aria-hidden="true" className="absolute left-0 block h-px w-px" style={{ top: `calc(${((scrollFor(s.z - 1) / LENGTH) * LENGTH * 100).toFixed(1)}svh + 110px)` }} />
      ))}

      <div ref={stageRef} className="tour-stage sticky overflow-hidden bg-paper">
        <canvas ref={canvasRef} aria-hidden="true" style={{ opacity: 0 }} className="absolute inset-0 h-full w-full" />

        <div className="pointer-events-none absolute inset-0 z-[500]"><PowerFcHero tour /></div>
        <div ref={lightRef} aria-hidden="true" style={{ opacity: 0 }} className="pointer-events-none absolute inset-0 z-[550] bg-white" />

        {/* The way in */}
        <Stand z={Z.start}>
          <div className="absolute top-[13%] left-1/2 w-max -translate-x-1/2 text-center text-white">
            <p className={`m-0 ${mono} text-white/70`}>Power Soccer &amp; Power FC</p>
            <p className={`${title} mt-3 origin-center`}>Welcome in.</p>
          </div>
          <ScrollPrompt light />
        </Stand>


        {/* In the tunnel: the club */}
        <Stand z={Z.club} far={3}>
          <div className="absolute top-[46%] left-1/2 w-[min(620px,86vw)] -translate-x-1/2 -translate-y-1/2 border-2 border-ink bg-paper p-[clamp(1.25rem,3vw,2.5rem)] shadow-[10px_12px_0_var(--color-green)]">
            <span aria-hidden="true" className="absolute top-0 right-0 h-2 w-20 bg-green" />
            <p className={`m-0 ${mono} text-ink/60`}>01 &mdash; The club</p>
            <h2 className={`${title} mt-3 !text-[clamp(2.1rem,min(5vw,9svh),4.4rem)]`}>Since 1996.</h2>
            <p className="mt-5 mb-0 font-display text-[clamp(1rem,1.5vw,1.3rem)] leading-[1.35]">A soccer coaching resource for Canadian players and coaches.</p>
            <p className="mt-3 mb-0 text-[0.98rem] leading-relaxed text-ink/80">Year-round soccer schools, summer camps, team and private training, and the Power FC academy, all across Toronto and the GTA.</p>
          </div>
        </Stand>

        {/* On the pitch: Power Soccer Inc. beside the players */}
        <Stand z={Z.soccer}>
          <div className="absolute top-[9%] left-[6%] flex w-[58%] flex-col gap-[clamp(0.7rem,2.2svh,1.4rem)] max-[860px]:top-[6%] max-[860px]:left-5 max-[860px]:w-[calc(100%-2.5rem)]">
            <p className={`m-0 w-fit bg-paper pr-2 ${mono} text-ink/60`}>02 &mdash; Est. 1996</p>
            <h2 className={`${title} whitespace-nowrap`}>Power Soccer</h2>
            <p className="m-0 w-fit max-w-[30rem] bg-paper pr-2 text-[clamp(0.98rem,1.2vw,1.15rem)] leading-relaxed text-ink/80">Soccer schools, summer camps, and team and private training for every young player.</p>
            <Link href="/draft/power-soccer/" className={button}>Visit Power Soccer &rarr;</Link>
          </div>
        </Stand>

        {/* Further up the pitch: Power FC and its crest */}
        <Stand z={Z.fc}>
          <span className="absolute top-1/2 left-[9%] grid aspect-square w-[min(38vw,66svh)] -translate-y-1/2 place-items-center max-[860px]:top-[68%] max-[860px]:left-1/2 max-[860px]:w-[min(64vw,40svh)] max-[860px]:-translate-x-1/2">
            <Blobs viewBox="0 0 300 300" dots={SPLATS[1]} width={46} className="absolute inset-0 h-full w-full" />
            <FcCrest title="Power FC" className="relative block h-auto w-[62%] drop-shadow-[8px_10px_0_rgba(13,15,14,0.9)]" />
          </span>
          <div className="absolute top-[14%] left-[54%] flex w-[40%] flex-col gap-[clamp(0.7rem,2.2svh,1.4rem)] max-[860px]:top-[6%] max-[860px]:left-5 max-[860px]:w-[calc(100%-2.5rem)]">
            <p className={`m-0 w-fit bg-paper pr-2 ${mono} text-ink/60`}>03 &mdash; Est. 2005</p>
            <h2 className={title}>Power FC</h2>
            <p className="m-0 w-fit bg-paper pr-2 text-[clamp(0.98rem,1.2vw,1.15rem)] leading-relaxed text-ink/80">The high performance academy. Boys U8&ndash;U18 and girls U8&ndash;U14, January to November.</p>
            <Link href="/draft/power-fc/" className={button}>Visit Power FC &rarr;</Link>
          </div>
        </Stand>

        {/* The locations: signposts on both sides of the way */}
        <Stand z={Z.locations} far={3.2}>
          <div className="absolute top-[7%] left-1/2 w-max -translate-x-1/2 text-center max-[860px]:top-[5%]">
            <p className={`m-0 ${mono} text-ink/60`}>04 &mdash; Toronto</p>
            <h2 className={`${title} origin-center`}>Locations</h2>
          </div>
        </Stand>
        {SIGNS.map((l, i) => {
          const left = i % 2 === 0;
          return (
            <Stand key={l.id} z={Z.locations + Math.floor(i / 2) * SIGN_GAP} far={4.6}>
              <div className="absolute bottom-[12%] flex w-[clamp(158px,19vw,320px)] -translate-x-1/2 flex-col items-center" style={{ left: left ? "calc(50% - max(26vw, 86px))" : "calc(50% + max(26vw, 86px))", height: `${i % 4 < 2 ? 50 : 56}%` } as CSSProperties}>
                <a href={mapHref(l)} target="_blank" rel="noopener noreferrer" className="group pointer-events-auto relative block w-full border-2 border-ink bg-paper p-4 text-ink no-underline transition-colors hover:bg-green focus-visible:bg-green max-sm:p-2.5">
                  <span aria-hidden="true" className="absolute top-0 left-0 h-1.5 w-full bg-green" />
                  <span className="mt-1 block font-display text-[clamp(0.95rem,1.35vw,1.4rem)] uppercase leading-tight">{l.name}</span>
                  <span className="mt-1.5 block text-[0.85rem] leading-snug text-ink/75 group-hover:text-ink">{l.venue || l.address.split(",")[0] || "Toronto, ON"}</span>
                  <span className={`mt-2 block ${mono} text-[0.66rem] text-ink/60 group-hover:text-ink`}>Open map &rarr;</span>
                </a>
                <span aria-hidden="true" className="block w-1.5 flex-1 bg-ink" />
              </div>
            </Stand>
          );
        })}

        {/* The goal: contact */}
        <Stand z={Z.goal}>
          <div className="absolute top-[5%] left-1/2 w-max -translate-x-1/2 text-center">
            <p className={`m-0 ${mono} text-ink/60`}>05 &mdash; Contact</p>
            <h2 className={`${title} origin-center !text-[clamp(1.9rem,min(5vw,8svh),5rem)]`}>Come and play.</h2>
          </div>
          <div className="absolute top-[54%] left-1/2 flex w-[min(720px,84vw)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[clamp(0.6rem,2svh,1.4rem)] text-center">
            <a href={CONTACT.emailHref} className="pointer-events-auto bg-paper px-3 font-display text-[clamp(1.05rem,2.9vw,2.6rem)] uppercase leading-[1.4] text-ink decoration-green decoration-[0.09em] underline-offset-[0.2em] hover:bg-green">{CONTACT.email}</a>
            <a href={CONTACT.phoneHref} className={`pointer-events-auto inline-flex min-h-11 items-center bg-paper px-3 ${mono} !text-[0.95rem]`}>{CONTACT.phone}</a>
            <a href={mapHref(LOCATIONS[0])} target="_blank" rel="noopener noreferrer" className={`pointer-events-auto bg-paper px-3 py-1 ${mono} no-underline hover:underline`}>{CONTACT.address}</a>
            <span className="flex flex-wrap justify-center gap-3">
              <Link href="/draft/power-soccer/" className={button}>Power Soccer</Link>
              <Link href="/draft/power-fc/" className={button}>Power FC</Link>
            </span>
          </div>
        </Stand>

        {/* How far along the tour you are */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] opacity-0 transition-opacity duration-500 data-on:opacity-100">
          <span ref={labelRef} className={`absolute right-[6%] bottom-3 bg-paper px-1.5 ${mono} text-ink max-[860px]:right-5`} />
          <span ref={barRef} className="block h-1 w-full origin-left scale-x-0 bg-green" />
        </div>
      </div>
    </section>
  );
}

const REDUCE = "(prefers-reduced-motion: reduce)";
const watchReduce = (on: () => void) => {
  const q = window.matchMedia(REDUCE);
  q.addEventListener("change", on);
  return () => q.removeEventListener("change", on);
};

export default function ClubTour() {
  const flat = useSyncExternalStore(watchReduce, () => window.matchMedia(REDUCE).matches, () => false);
  if (!flat) return <Tour />;
  return (
    <ScrollBounce>
      <PowerFcHero intro scrollAway />
      <DraftChoice />
      <DraftInfo />
    </ScrollBounce>
  );
}
