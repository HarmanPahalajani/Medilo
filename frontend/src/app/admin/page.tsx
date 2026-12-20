import type { Metadata } from "next";
import { AdminClient } from "./admin-client";

export const metadata: Metadata = {
  title: "Admin",
  description:
    "Protected administration console for providers, source-backed pricing, and the audit trail.",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminClient />;
}
