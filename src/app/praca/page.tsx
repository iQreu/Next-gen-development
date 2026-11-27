import type { Metadata } from "next";
import { JobsView } from "@/components/jobs/jobs-view";
import { jobListings } from "@/lib/jobs-data";

export const metadata: Metadata = {
  title: "Oferty pracy",
  description: "Oferty pracy z widełkami i z informacją, kogo znasz w każdej firmie.",
};

export default function JobsPage() {
  return <JobsView jobs={jobListings} />;
}
