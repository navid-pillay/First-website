import type { ReactNode } from "react";
import Blobs, { type Dot } from "@/components/heroes/Blobs";
import DotCluster from "@/components/heroes/DotCluster";
import { Sparkle } from "@/components/heroes/FcHeroArt";
import Reveal from "@/components/Reveal";
import { LOCATIONS, type Location } from "@/lib/locations";
import { CONTACT } from "@/lib/site";

// The bottom of the draft's home page: About, Locations and Contact, which the
// navigation bar leads to. Same poster language as the hero: ruled bands,
// numbered lines, skewed headlines, a few jelly blobs. The words come from the
// club's existing About page.

const mono = "font-mono text-[0.72rem] font-semibold uppercase leading-[1.5] tracking-[0.14em]";
const underline = "no-underline decoration-green decoration-2 underline-offset-4 hover:underline focus-visible:underline";

const BLOB = { viewBox: "0 0 260 150", dots: [[60, 60, 34], [122, 44, 22], [170, 74, 30], [222, 50, 12], [96, 112, 14], [20, 116, 8]] as Dot[], trails: ["60,60 122,44 170,74"], width: 26 };
const SMALL_BLOB = { viewBox: "0 0 180 140", dots: [[50, 70, 30], [104, 56, 22], [144, 84, 18], [30, 120, 8]] as Dot[], trails: ["50,70 104,56 144,84"], width: 22 };

const VALUES: [string, string][] = [
  ["Smart soccer", "Coaches give players the confidence to find their own solutions in the game."],
  ["All ball", "All training is done with the ball, building skill and confidence."],
  ["Game sense", "Quick decisions and good habits from an early age, with lots of game play."],
];

const mapHref = (l: Location) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address || `${l.name}, Toronto, ON`)}`;

/** One section: a ruled line, its number, a headline on the left and its content on the right. */
function Block({ id, n, title, outlined = false, children }: { id: string; n: string; title: string; outlined?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative scroll-mt-[76px] border-t border-ink pt-2.5 pb-[clamp(5rem,11vw,10rem)] max-sm:scroll-mt-[104px]">
      <span aria-hidden="true" className={`${mono} text-ink/60`}>{n}</span>
      <div className="mt-8 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-10 gap-y-8 max-[860px]:grid-cols-1">
          <h2 id={`${id}-title`} className="m-0 text-[clamp(2.2rem,4.4vw,5rem)] uppercase leading-[0.98] tracking-[-0.01em]">
            <span className={`block ${outlined ? "text-transparent [-webkit-text-stroke:2px_var(--color-ink)]" : "origin-left -skew-x-[10deg]"}`}>{title}</span>
          </h2>
        <div>{children}</div>
      </div>
    </section>
  );
}

export default function DraftInfo() {
  return (
    <div className="relative overflow-x-clip">
      <div className="relative mx-auto w-full max-w-[1920px] px-[6%] max-[860px]:px-5">
        <Block id="about" n="04" title="About" outlined>
          <Blobs {...BLOB} className="absolute top-[52%] left-[4%] w-[13%] mix-blend-multiply max-[860px]:hidden" />
          <DotCluster style={{ left: "20%", top: "36%", width: "13%", height: "18%" }} className="absolute max-[860px]:hidden" />
          <Reveal>
            <p className="m-0 max-w-[46ch] font-display text-[clamp(1.25rem,1.9vw,2rem)] leading-[1.35]">
              A soccer coaching resource for Canadian players and coaches since 1996.
            </p>
            <p className="mt-6 mb-0 max-w-[62ch] text-[1.05rem] text-ink/80">
              Power Soccer offers year-round soccer schools, summer camps, team training and private training across Toronto and the GTA. Power FC is our academy team program, formed in 2005 to give players a competitive pathway.
            </p>
          </Reveal>
          <dl className="m-0 mt-12 grid grid-cols-3 gap-8 max-[1100px]:grid-cols-1 max-[1100px]:gap-5">
            {VALUES.map(([name, text]) => (
              <Reveal key={name} className="border-t border-ink/30 pt-3">
                <dt className="font-display text-[1.05rem] uppercase leading-tight">{name}</dt>
                <dd className="m-0 mt-2 text-[0.95rem] leading-relaxed text-ink/75">{text}</dd>
              </Reveal>
            ))}
          </dl>
        </Block>

        <Block id="locations" n="05" title="Locations">
          <Sparkle className="absolute top-[46%] left-[26%] w-[2.6%] min-w-5 text-ink max-[860px]:hidden" />
          <ul className="m-0 grid list-none grid-cols-2 gap-x-8 p-0 max-sm:grid-cols-1">
            {LOCATIONS.filter((l) => l.type === "Program Location").map((l) => (
              <li key={l.id} className="border-t border-ink/30">
                <a href={mapHref(l)} target="_blank" rel="noopener noreferrer" className={`group flex min-h-[5.4rem] items-start justify-between gap-4 py-3 text-ink ${underline}`}>
                  <span>
                    <span className="block font-display text-[1.05rem] uppercase leading-tight">{l.name}</span>
                    <span className="mt-1 block text-[0.9rem] leading-snug text-ink/70">{[l.venue, l.address.split(",")[0]].filter(Boolean).join(" · ") || "Toronto, ON"}</span>
                  </span>
                  <span aria-hidden="true" className={`${mono} whitespace-nowrap text-ink/60 transition-colors group-hover:text-ink`}>Map &#8599;&#xFE0E;</span>
                  <span className="sr-only">(opens Google Maps)</span>
                </a>
              </li>
            ))}
          </ul>
        </Block>

        <Block id="contact" n="06" title="Contact">
          <Blobs {...SMALL_BLOB} className="absolute top-[48%] left-[22%] w-[8%] mix-blend-multiply max-[860px]:hidden" />
          {/* No Reveal here: at the very end of the page it might never trigger */}
          <div>
            <a href={CONTACT.emailHref} className="inline-block max-w-full font-display text-[clamp(1.15rem,3vw,3.2rem)] uppercase leading-[1.2] text-ink decoration-green decoration-[0.09em] underline-offset-[0.2em] hover:bg-green hover:no-underline">
              {CONTACT.email}
            </a>
          </div>
          <div className={`mt-10 grid grid-cols-3 gap-6 border-t border-ink/30 pt-3 ${mono} max-sm:grid-cols-1`}>
            <span><span className="text-ink/60">Call</span><br /><a href={CONTACT.phoneHref} className={`inline-flex min-h-11 items-center ${underline}`}>{CONTACT.phone}</a></span>
            <span className="col-span-2 max-sm:col-span-1"><span className="text-ink/60">Head office</span><br />
              <a href={mapHref(LOCATIONS[0])} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center ${underline}`}>{CONTACT.address}</a>
            </span>
          </div>
        </Block>
      </div>
    </div>
  );
}
