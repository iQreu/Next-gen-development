import type { Metadata } from "next";
import { CollectionsView } from "@/views/collections-view";

export const metadata: Metadata = { title: "Kolekcje" };

export default function CollectionsPage() {
  return <CollectionsView />;
}
