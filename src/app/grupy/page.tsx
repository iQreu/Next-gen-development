import type { Metadata } from "next";
import { GroupsView } from "@/components/groups/groups-view";

export const metadata: Metadata = {
  title: "Grupy",
  description: "Grupy z pracy i z życia: Twoje społeczności i propozycje do odkrycia.",
};

export default function GroupsPage() {
  return <GroupsView />;
}
