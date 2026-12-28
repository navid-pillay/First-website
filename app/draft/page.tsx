import type { Metadata } from "next";
import DraftNav from "@/components/DraftNav";
import ClubTour from "@/components/tour/ClubTour";

// Draft: the club tour. It opens on the Power FC hero with its opening
// sequence; scrolling then travels forward into the page instead of down it.
export const metadata: Metadata = {
  title: "Power Soccer & Power FC | Toronto",
  robots: { index: false, follow: false },
};

export default function DraftPage() {
  return (
    <>
      <DraftNav />
      <main className="bg-paper">
        <ClubTour />
      </main>
    </>
  );
}
