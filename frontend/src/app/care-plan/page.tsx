import type { Metadata } from "next";
import { CarePlanClient } from "./care-plan-client";

export const metadata: Metadata = {
  title: "My care plan",
  description:
    "Keep a private care plan with appointments and tests, planned expenses and follow-up reminders.",
};

export default function CarePlanPage() {
  return <CarePlanClient />;
}
