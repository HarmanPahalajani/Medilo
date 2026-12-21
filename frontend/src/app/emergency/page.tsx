import type { Metadata } from "next";
import { EmergencyClient } from "./emergency-client";

export const metadata: Metadata = {
  title: "Emergency SOS & 108/112 Helplines",
  description:
    "Immediate access to 112, 108, 102, 104 Indian emergency helplines, red-flag signs, and nearby hospitals.",
};

export default function EmergencyPage() {
  return <EmergencyClient />;
}
