import type { Metadata } from "next";
import { SchemesClient } from "./schemes-client";

export const metadata: Metadata = {
  title: "Government Health Schemes (PM-JAY / CGHS / ESIC)",
  description:
    "Rules-based screening for Ayushman Bharat PM-JAY, 70+ Vaya Vandana, CGHS, ESIC, and state health assurance schemes.",
};

export default function SchemesPage() {
  return <SchemesClient />;
}
