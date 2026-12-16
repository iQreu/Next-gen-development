"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SelectionBar } from "@/components/ui/desk";
import { useSelection } from "@/lib/selection";

const AddToCollectionDialog = dynamic(() => import("@/features/collections/add-to-collection-dialog"), { ssr: false });

/** What can be done with the marked slides, above the dock. */
export function TableSelection() {
  const selection = useSelection();
  const [adding, setAdding] = useState(false);
  // Hidden routes keep their state; the dialog should be closed on return.
  useLayoutEffect(() => () => setAdding(false), []);

  return (
    <>
      <SelectionBar count={selection.size}>
        <Button variant="primary" onClick={() => setAdding(true)}>
          Dodaj do kolekcji
        </Button>
      </SelectionBar>
      {adding && <AddToCollectionDialog images={[...selection.values()]} open onClose={() => setAdding(false)} />}
    </>
  );
}
