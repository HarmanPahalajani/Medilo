import type { Metadata } from "next";
import { BillReviewClient } from "./bill-review-client";

export const metadata: Metadata = {
  title: "Bill Audit & Report Summarizer",
  description:
    "Audit hospital bills against indicative tariffs (with PII scrubbing) and generate bilingual lab/discharge summaries.",
};

export default function BillReviewPage() {
  return <BillReviewClient />;
}
