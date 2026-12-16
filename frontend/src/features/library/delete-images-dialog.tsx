"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { deleteImage, isNotFound, type Image } from "@/lib/api";
import { runEach } from "@/lib/batch";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { forgetDeletedImage, refreshImageLists } from "@/lib/image-cache";

export interface DeleteImagesDialogProps {
  open: boolean;
  /** The marked images. Deleted ones leave the selection, so after a partial failure the rest remains here. */
  images: readonly Image[];
  /** How many of them are not on the screen, so nobody deletes more than they see. */
  hidden: number;
  onClose: () => void;
  onDeleted: (count: number) => void;
}

const SHOWN_TITLES = 4;

export function DeleteImagesDialog({ open, images, hidden, onClose, onDeleted }: DeleteImagesDialogProps) {
  const queryClient = useQueryClient();
  const [job, setJob] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // While deleting, `images` shrinks; the dialog keeps talking about the same batch.
  const total = job?.total ?? images.length;

  async function run() {
    setError(null);
    const batch = [...images];
    const { done, failed, reason } = await runEach(
      batch,
      async (image) => {
        try {
          await deleteImage(image.id);
        } catch (failure) {
          // Someone else was faster: the result is what the user wanted.
          if (!isNotFound(failure)) throw failure;
        }
        forgetDeletedImage(queryClient, image.id);
      },
      (done, total) => setJob({ done, total }),
    );
    setJob(null);

    const deleted = done.length;
    if (deleted > 0) refreshImageLists(queryClient);
    if (failed.length === 0) {
      onDeleted(deleted);
      return;
    }
    setError(
      deleted > 0
        ? `Usunięto ${deleted} z ${batch.length}. Pozostałe są nadal zaznaczone. ${reason}`
        : `Nie udało się usunąć. ${reason}`,
    );
  }

  const titles = images.slice(0, SHOWN_TITLES);
  const rest = images.length - titles.length;
  return (
    <ConfirmDialog
      open={open}
      title={total === 1 ? "Usunąć zdjęcie?" : `Usunąć ${countLabel(total, IMAGE_FORMS)}?`}
      message={
        <>
          <ul className="space-y-1">
            {titles.map((image) => (
              <li key={image.id} className="truncate font-semibold">
                {image.title}
              </li>
            ))}
            {rest > 0 && <li className="text-fg-soft">i jeszcze {countLabel(rest, IMAGE_FORMS)}</li>}
          </ul>
          <p className="mt-4 text-fg-soft">
            {total === 1 ? "Zniknie z biblioteki i z kolekcji." : "Znikną z biblioteki i z kolekcji."} Tego nie można
            cofnąć.
            {hidden > 0 && !job && ` Uwaga: ${countLabel(hidden, IMAGE_FORMS)} z tej listy nie widać teraz na ekranie.`}
          </p>
        </>
      }
      confirmLabel={error ? "Spróbuj ponownie" : total === 1 ? "Usuń zdjęcie" : `Usuń ${countLabel(total, IMAGE_FORMS)}`}
      pendingLabel={job && job.total > 1 ? `Usuwanie ${job.done + 1} z ${job.total}` : "Usuwanie…"}
      pending={job !== null}
      error={error}
      onConfirm={() => void run()}
      onCancel={() => {
        setError(null);
        onClose();
      }}
    />
  );
}
