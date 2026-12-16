import { Suspense } from "react";
import { TableView, TableViewFallback } from "@/features/table/table-view";

// The view reads ?q= with useSearchParams, so it sits behind a Suspense boundary.
export default function TablePage() {
  return (
    <Suspense fallback={<TableViewFallback />}>
      <TableView />
    </Suspense>
  );
}
