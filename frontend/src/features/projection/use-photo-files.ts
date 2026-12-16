"use client";

import { useEffect, useState } from "react";
import { mediaUrl, type Image } from "@/lib/api";
import { getKnownImage, loadImage, type KnownImage } from "@/lib/image-loader";

const DEFAULT_RATIO = 3 / 2;

interface Known {
  src: string | null;
  file: KnownImage | null;
}

export interface PhotoFiles {
  thumb: string | null;
  full: string | null;
  /** The thumbnail, once it is here. */
  preview: KnownImage | null;
  /** Width / height, from the best file seen so far. */
  ratio: number;
  /** Pixels of the large file once it is here; null when only the thumbnail works. */
  size: { width: number; height: number } | null;
  /** The large file is on the screen, or will not come. */
  settled: boolean;
  onLoad: (file: KnownImage, from: string) => void;
  onError: () => void;
}

/** What is known about the two files of a photo: the slide's thumbnail first, then the large one. */
export function usePhotoFiles(image: Pick<Image, "thumb_src" | "full_src">): PhotoFiles {
  const thumb = mediaUrl(image.thumb_src);
  const full = mediaUrl(image.full_src);
  const [knownThumb, setKnownThumb] = useState<Known>(() => ({ src: thumb, file: getKnownImage(thumb) ?? null }));
  const [knownFull, setKnownFull] = useState<Known>(() => ({ src: full, file: getKnownImage(full) ?? null }));
  const [failed, setFailed] = useState<string | null>(null);

  // An edited address makes a new file; what was known about the old one no longer counts.
  const thumbFile = knownThumb.src === thumb ? knownThumb.file : null;
  const fullFile = knownFull.src === full ? knownFull.file : null;

  // Direct visit: nothing is cached, so the light thumbnail goes ahead of the large file.
  const needsThumb = thumb !== null && thumb !== full && !thumbFile && !fullFile;
  useEffect(() => {
    if (!needsThumb || !thumb) return;
    const controller = new AbortController();
    loadImage(thumb, { signal: controller.signal, priority: "high" }).then(
      (file) => setKnownThumb({ src: thumb, file }),
      () => undefined, // the large file may still work
    );
    return () => controller.abort();
  }, [needsThumb, thumb]);

  const best = fullFile ?? thumbFile;
  return {
    thumb,
    full,
    preview: thumbFile,
    ratio: best && best.height > 0 ? best.width / best.height : DEFAULT_RATIO,
    size: fullFile,
    settled: fullFile !== null || failed === full,
    onLoad: (file, from) => {
      if (from === full) {
        setKnownFull({ src: full, file });
      } else {
        // The large file did not load and the thumbnail took its place.
        setKnownThumb({ src: thumb, file });
        setFailed(full);
      }
    },
    onError: () => setFailed(full),
  };
}
