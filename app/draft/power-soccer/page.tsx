import type { Metadata } from "next";
import DraftProgramPage from "@/components/DraftProgramPage";

export const metadata: Metadata = {
  title: "Power Soccer Inc. | Training & Soccer Schools",
  robots: { index: false, follow: false },
};

export default function DraftPowerSoccerPage() {
  return <DraftProgramPage program="power-soccer" />;
}
