"use client";

import type { CSSProperties } from "react";
import { PencilMark } from "@/components/ui/pencil-mark";
import { SlideMount, slideTilt, type SlideImage } from "@/components/ui/slide-mount";
import { EmptyMount, SlidePlaceholder } from "@/components/ui/states";
import type { Collection, Image } from "@/lib/api";
import { collectionPencil } from "@/lib/collection-pencil";
import styles from "./collections.module.css";

const FAN_SIZE = 5;

/**
 * A handful of the collection's slides, the first one on top and circled in the
 * collection's pencil. Decorative: the name beside it says the same in words.
 * Until `images` arrive the top slide comes from `cover_src` and the rest are undeveloped.
 */
export function SlideFan({ collection, images }: { collection: Collection; images: readonly Image[] | undefined }) {
  const count = Math.min(FAN_SIZE, images?.length ?? collection.image_count);
  const cover: SlideImage = {
    id: 0,
    title: "",
    date_created: null,
    center: null,
    source: "nasa_images",
    thumb_src: collection.cover_src,
  };
  const { color } = collectionPencil(collection.id);

  return (
    <div className={styles.fan} inert>
      {count === 0 && (
        <div className={styles.fanSlide} style={{ "--i": 0, "--lean": "0deg", zIndex: 1 } as CSSProperties}>
          <EmptyMount className="rotate-0" />
          <PencilMark seed={collection.id} color={color} animate={false} />
        </div>
      )}
      {Array.from({ length: count }, (_, i) => {
        const image = images ? images[i] : i === 0 ? cover : null;
        return (
          <div
            key={i}
            className={styles.fanSlide}
            style={
              {
                "--i": i,
                // A hand never lays them evenly, but always the same for a given slide.
                "--lean": `${i * 3.4 - 2.5 + slideTilt(image?.id || collection.id + i) * 0.9}deg`,
                zIndex: count - i,
              } as CSSProperties
            }
          >
            {image ? <SlideMount image={image} morph={false} /> : <SlidePlaceholder />}
            {i === 0 && <PencilMark seed={collection.id} color={color} animate={false} />}
          </div>
        );
      })}
    </div>
  );
}
