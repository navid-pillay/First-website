import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import psLogo from "@/assets/power-soccer-logo.png";
import FcCrest from "@/components/FcCrest";
import { CONTACT } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Z } from "./camera";

// The club's information, in pieces. Each stop before the hero is a burst: as
// you come up to it, its pieces leap out at you one after another from far
// ahead, land scattered around the view at different depths, and fly past as
// you go on (ClubTour moves them, on springs). The words come from the club's
// existing pages (About, Power Soccer, Power FC, Locations).

const mono = "font-mono text-[clamp(0.68rem,0.85vw,0.95rem)] font-semibold uppercase leading-[1.45] tracking-[0.12em]";
const HUGE = "font-display text-[clamp(4.6rem,min(17vw,30svh),17rem)] leading-none";
const BIG = "font-display text-[clamp(1.8rem,min(5.4vw,9.5svh),5.6rem)] uppercase leading-[0.95] whitespace-nowrap";
const LARGE = "font-display text-[clamp(1.45rem,min(3.5vw,6.6svh),3.9rem)] uppercase leading-[1] whitespace-nowrap";
const MID = "font-display text-[clamp(1.05rem,min(2.5vw,4.6svh),2.6rem)] uppercase leading-tight whitespace-nowrap";
const OUTLINE = "text-paper [-webkit-text-stroke:2px_var(--color-ink)]";
const GREEN = "bg-green px-[0.5em] py-[0.18em] text-ink";
const INK = "bg-ink px-[0.5em] py-[0.18em] text-white";
const PAPER = "border-2 border-ink bg-paper px-[0.5em] py-[0.18em] text-ink";
const NOTE = "w-[clamp(190px,19vw,300px)] border-2 border-ink bg-paper p-3 text-[clamp(0.82rem,1.05vw,1.1rem)] max-[860px]:p-2.5 leading-snug text-ink";
const LINK = "no-underline transition-colors";

type Bit = {
  /** Where it lands, in % of the view: [x, y] of its centre, and the same on phones. */
  at: [number, number]; phone: [number, number];
  /** Its depth: 1 is level with the stop, more is further back. */
  deep?: number;
  /** How it ends up tilted, in degrees. */
  tilt?: number;
  className: string; children: ReactNode; href?: string;
};

const VISIT = cn(mono, LINK, "border-2 bg-ink px-5 py-3 text-white hover:bg-green hover:text-ink");

export const BURSTS: { z: number; label: string; bits: Bit[] }[] = [
  {
    z: Z.club, label: "The club",
    bits: [
      { at: [34, 36], phone: [50, 26], deep: 1.4, tilt: -5, className: cn(HUGE, OUTLINE), children: "1996" },
      { at: [15, 14], phone: [24, 13], deep: 0.95, tilt: -5, className: cn(BIG, INK), children: "Since" },
      { at: [76, 20], phone: [56, 40], deep: 1.2, tilt: 4, className: cn(MID, GREEN), children: "Toronto & the GTA" },
      { at: [77, 44], phone: [36, 56], deep: 0.9, tilt: -3, className: NOTE, children: "Started as a coaching resource for Canada's growing number of players and coaches." },
      { at: [20, 66], phone: [64, 75], deep: 0.85, tilt: 3, className: NOTE, children: "Now one of the most respected player development programs in Canada." },
      { at: [55, 74], phone: [38, 91], deep: 1.1, tilt: -4, className: cn(MID, PAPER), children: "Fair play & respect" },
    ],
  },
  {
    z: Z.map, label: "Where we play",
    bits: [
      { at: [25, 11], phone: [38, 7], deep: 1.2, tilt: -4, className: cn(LARGE, GREEN), children: "Across Toronto" },
      { at: [85, 74], phone: [70, 83], deep: 0.95, tilt: 2, className: NOTE, children: <>Close to home for families throughout the city.<span className={cn(mono, "mt-2 flex items-center gap-2 text-[0.66rem]")}><i className="h-2.5 w-2.5 rounded-full border border-ink bg-green" />Training</span><span className={cn(mono, "flex items-center gap-2 text-[0.66rem]")}><i className="h-2.5 w-2.5 border border-ink bg-green" />PA day camps</span><span className={cn(mono, "flex items-center gap-2 text-[0.66rem]")}><i className="h-2.5 w-2.5 rotate-45 border border-ink bg-green" />Team training</span></> },
    ],
  },
  {
    z: Z.split, label: "One organization, two sides",
    bits: [
      { at: [50, 10], phone: [50, 7], deep: 1.4, tilt: -2, className: cn(LARGE, PAPER), children: "One organization" },
      { at: [25, 31], phone: [26, 21], deep: 1.1, tilt: -4, className: "", children: <Image src={psLogo} alt="" className="h-auto w-[clamp(130px,21vw,360px)]" /> },
      { at: [75, 31], phone: [76, 21], deep: 1.1, tilt: 4, className: "", children: <FcCrest className="h-[clamp(96px,min(17vw,27svh),260px)] w-auto" /> },
      { at: [25, 53], phone: [36, 37], deep: 0.95, tilt: 3, className: cn(LARGE, INK), children: "Power Soccer Inc." },
      { at: [75, 53], phone: [62, 68], deep: 0.95, tilt: -3, className: cn(LARGE, GREEN), children: "Power FC" },
      { at: [25, 73], phone: [38, 52.5], deep: 0.9, tilt: -2, className: NOTE, children: <><b>The training and development side.</b> Soccer schools, camps, team and private training, since 1996.</> },
      { at: [75, 73], phone: [62, 82], deep: 0.9, tilt: 2, className: NOTE, children: <><b>The competitive side.</b> The high performance academy, with boys and girls squads, since 2005.</> },
    ],
  },
  {
    z: Z.programs, label: "Power Soccer Inc.",
    bits: [
      { at: [50, 10], phone: [50, 8], deep: 1.4, tilt: -3, className: cn(LARGE, INK), children: "Power Soccer Inc." },
      { at: [23, 27], phone: [42, 19], deep: 0.95, tilt: -5, className: cn(LARGE, GREEN), children: "Soccer schools" },
      { at: [77, 29], phone: [60, 41], deep: 1.1, tilt: 4, className: cn(LARGE, PAPER), children: "Summer camps" },
      { at: [19, 45], phone: [60, 30], deep: 0.9, tilt: 2, className: NOTE, children: "Fall and winter classes for ages 4 to 15." },
      { at: [80, 47], phone: [34, 50], deep: 0.95, tilt: -4, className: cn(MID, INK), children: "PA day camps" },
      { at: [25, 63], phone: [62, 60], deep: 0.9, tilt: -3, className: cn(MID, INK), children: "Team training" },
      { at: [74, 63], phone: [38, 70], deep: 0.9, tilt: 4, className: cn(MID, GREEN), children: "Private training" },
      { at: [50, 47], phone: [66, 80], deep: 1.5, tilt: 0, className: cn(MID, PAPER), children: "Adult clinics" },
      { at: [50, 82], phone: [50, 91], deep: 1, tilt: 0, href: "/draft/power-soccer/", className: cn(VISIT, "border-ink"), children: <>Visit Power Soccer &rarr;</> },
    ],
  },
  {
    z: Z.contact, label: "Contact",
    bits: [
      { at: [27, 22], phone: [50, 13], deep: 1.4, tilt: -6, className: cn(BIG, "text-[clamp(2.3rem,min(8vw,14svh),8rem)]", OUTLINE), children: "Say hello." },
      { at: [72, 36], phone: [50, 32], deep: 0.9, tilt: 3, href: CONTACT.phoneHref, className: cn(LARGE, LINK, GREEN, "hover:bg-ink hover:text-white"), children: CONTACT.phone },
      { at: [31, 53], phone: [50, 52], deep: 1, tilt: -3, href: CONTACT.emailHref, className: cn(MID, LINK, INK, "text-[clamp(1.05rem,min(3vw,5.4svh),3rem)] hover:bg-green hover:text-ink"), children: CONTACT.email },
      { at: [70, 72], phone: [54, 73], deep: 0.95, tilt: 4, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CONTACT.address)}`, className: cn(NOTE, LINK, "w-auto whitespace-nowrap hover:bg-green"), children: <><span className={cn(mono, "block text-ink/60")}>Head office</span>{CONTACT.addressLines[0]}<br />{CONTACT.addressLines[1]}</> },
    ],
  },
  {
    z: Z.values, label: "How we train",
    bits: [
      { at: [50, 9], phone: [50, 7], deep: 1.4, tilt: -3, className: cn(MID, PAPER), children: "How we train" },
      { at: [22, 24], phone: [40, 17], deep: 1, tilt: -5, className: cn(LARGE, GREEN), children: "Smart soccer" },
      { at: [22, 43], phone: [64, 31], deep: 0.85, tilt: 2, className: NOTE, children: "Players get the confidence to find their own solutions in the game." },
      { at: [78, 26], phone: [66, 45], deep: 1.1, tilt: 5, className: cn(LARGE, INK), children: "All ball" },
      { at: [79, 46], phone: [34, 57], deep: 0.9, tilt: -3, className: NOTE, children: "All training is done with the ball. Fitness comes through ball skills." },
      { at: [35, 74], phone: [40, 72], deep: 0.95, tilt: -4, className: cn(LARGE, PAPER), children: "Game sense" },
      { at: [73, 76], phone: [62, 88], deep: 0.85, tilt: 3, className: NOTE, children: "Quick decisions, good habits, and lots of game play." },
    ],
  },
  {
    z: Z.mission, label: "What we believe",
    bits: [
      { at: [28, 15], phone: [42, 9], deep: 1.3, tilt: -4, className: cn(LARGE, INK), children: "Enjoy the game." },
      { at: [70, 30], phone: [56, 21], deep: 1.1, tilt: 3, className: cn(LARGE, GREEN), children: "Make mistakes." },
      { at: [30, 41], phone: [42, 34], deep: 0.95, tilt: -3, className: cn(LARGE, PAPER), children: "Develop best." },
      { at: [77, 53], phone: [64, 50], deep: 0.9, tilt: -3, className: NOTE, children: "Players are free to express themselves, with clear feedback on how to improve." },
      { at: [22, 67], phone: [35, 68], deep: 0.85, tilt: 3, className: NOTE, children: "Qualified, enthusiastic coaches who let players solve problems." },
      { at: [61, 80], phone: [62, 86], deep: 0.95, tilt: 2, className: NOTE, children: "Player Profile reports and constant contact with coaches." },
    ],
  },
  {
    z: Z.academy, label: "Power FC",
    bits: [
      { at: [54, 10], phone: [50, 9], deep: 1.4, tilt: -3, className: cn(BIG, GREEN), children: "Power FC" },
      { at: [22, 38], phone: [50, 25], deep: 1.3, tilt: -6, className: cn(HUGE, "text-[clamp(4rem,min(12vw,21svh),12rem)] text-ink [-webkit-text-stroke:2px_var(--color-paper)]"), children: "2005" },
      { at: [77, 29], phone: [40, 41], deep: 0.95, tilt: 4, className: cn(LARGE, PAPER), children: "Boys U8–U18" },
      { at: [76, 50], phone: [58, 53], deep: 0.9, tilt: -4, className: cn(LARGE, GREEN), children: "Girls U8–U14" },
      { at: [23, 65], phone: [42, 65], deep: 0.9, tilt: 4, className: cn(MID, PAPER), children: "January–November" },
      { at: [57, 76], phone: [58, 81], deep: 0.85, tilt: -2, className: NOTE, children: "The high performance academy: a full season, age group squads, one crest." },
    ],
  },
  {
    z: Z.joining, label: "How to join Power FC",
    bits: [
      { at: [50, 10], phone: [50, 8], deep: 1.4, tilt: -2, className: cn(MID, PAPER), children: "How to join" },
      { at: [22, 25], phone: [42, 18], deep: 1.1, tilt: -4, className: cn(LARGE, GREEN), children: "1. Assessment" },
      { at: [21, 43], phone: [62, 31], deep: 0.95, tilt: 2, className: NOTE, children: "Every player starts with an evaluation. You can join during the season." },
      { at: [78, 27], phone: [36, 45], deep: 1.05, tilt: 4, className: cn(LARGE, PAPER), children: "2. Squad" },
      { at: [80, 46], phone: [62, 57], deep: 0.9, tilt: -2, className: NOTE, children: "Then you're placed in a boys or girls squad for your age." },
      { at: [27, 69], phone: [44, 71], deep: 0.95, tilt: -3, className: cn(LARGE, GREEN), children: "3. The crest" },
      { at: [76, 72], phone: [54, 88], deep: 1, tilt: 3, href: "/draft/power-fc/", className: cn(VISIT, "border-white"), children: <>Visit Power FC &rarr;</> },
    ],
  },
];

/** One burst's pieces. ClubTour finds them by data-bit and flies them in. */
export function Burst({ z, label, bits }: (typeof BURSTS)[number]) {
  return (
    <section aria-label={label} className="absolute inset-0">
      {bits.map((b, i) => {
        const place = { "data-bit": z, "data-order": i, "data-deep": b.deep ?? 1, "data-tilt": b.tilt ?? 0, "data-at": b.at.join(), "data-phone": b.phone.join() };
        const cls = cn("pointer-events-none absolute top-0 left-0 opacity-0 will-change-transform data-live:pointer-events-auto", b.className);
        if (!b.href) return <div key={i} {...place} className={cls}>{b.children}</div>;
        return b.href.startsWith("/")
          ? <Link key={i} {...place} href={b.href} className={cls}>{b.children}</Link>
          : <a key={i} {...place} href={b.href} {...(b.href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })} className={cls}>{b.children}</a>;
      })}
    </section>
  );
}
