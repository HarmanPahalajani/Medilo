import type { Metadata } from "next";
import { ProfileClient } from "./profile-client";

export const metadata: Metadata = {
  title: "Family profiles & pre-visit kit",
  description:
    "Manage private family care profiles and prepare bilingual checklists before clinic or hospital visits.",
};

export default function ProfilePage() {
  return <ProfileClient />;
}
