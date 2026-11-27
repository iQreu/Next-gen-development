import type { Metadata } from "next";
import { NetworkView } from "@/components/network/network-view";

export const metadata: Metadata = {
  title: "Twoja sieć",
  description: "Zaproszenia, propozycje znajomych i kontaktów zawodowych oraz urodziny i rocznice.",
};

export default function NetworkPage() {
  return <NetworkView />;
}
