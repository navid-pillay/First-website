import type { Metadata } from "next";
import DraftChoice from "@/components/DraftChoice";
import DraftInfo from "@/components/DraftInfo";
import DraftNav from "@/components/DraftNav";
import PowerFcHero from "@/components/heroes/PowerFcHero";
import ScrollBounce from "@/components/ScrollBounce";

// Draft: the Power FC hero with its opening sequence, then (as you scroll) the
// two programs, then About, Locations and Contact, under a sticky navigation
// bar. The content bounces a little
// as it scrolls and fades out under the bar. No footer or intro screen.
export const metadata: Metadata = {
  title: "Power Soccer & Power FC | Toronto",
  robots: { index: false, follow: false },
};

export default function DraftPage() {
  return (
    <>
      <DraftNav />
      <main className="bg-paper">
        <ScrollBounce>
          <PowerFcHero intro scrollAway />
          <DraftChoice />
          <DraftInfo />
        </ScrollBounce>
      </main>
    </>
  );
}
