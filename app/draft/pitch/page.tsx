import type { Metadata } from "next";
import DraftNav from "@/components/DraftNav";
import PitchExplorer from "@/components/PitchExplorer";

export const metadata: Metadata = {
  title: "The Pitch | Power Soccer & Power FC",
  robots: { index: false, follow: false },
};

export default function DraftPitchPage() {
  return (
    <>
      <DraftNav />
      <main className="bg-paper">
        <PitchExplorer />
      </main>
    </>
  );
}
