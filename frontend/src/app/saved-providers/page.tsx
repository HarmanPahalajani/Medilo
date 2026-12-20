import type { Metadata } from "next";
import { SavedProvidersClient } from "./saved-providers-client";

export const metadata: Metadata = {
  title: "Saved providers",
  description: "Providers you have shortlisted in your private Swasthya Setu account.",
};

export default function SavedProvidersPage() {
  return <SavedProvidersClient />;
}
