import type { Metadata } from "next";
import { LibraryView } from "@/views/library-view";

export const metadata: Metadata = { title: "Biblioteka" };

export default function LibraryPage() {
  return <LibraryView />;
}
