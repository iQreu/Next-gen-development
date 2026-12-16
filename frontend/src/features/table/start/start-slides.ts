import type { Image } from "../../../lib/api.ts";

/** Pages of the library to look at, so that the table is not covered with one search only. */
export function samplePages(total: number, pageSize: number): number[] {
  const last = Math.max(1, Math.ceil(total / pageSize));
  return [...new Set([1, Math.ceil((last + 1) / 2), last])];
}

/**
 * A varied handful from the library, always the same for the same library: one
 * from each page in turn, no two with the same title, evenly spread in a page.
 */
export function pickStartSlides(pages: readonly (readonly Image[])[], count: number): Image[] {
  const titles = new Set<string>();
  const thumbs = new Set<string | null>();
  const queues = pages.map((page) => {
    const items = spread(page);
    return [...items.filter((image) => !isCatalogNumber(image.title)), ...items.filter((image) => isCatalogNumber(image.title))];
  });
  const picked: Image[] = [];
  while (picked.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const next = take(queue, (image) => !titles.has(image.title) && !thumbs.has(image.thumb_url) && image.thumb_src !== null);
      if (!next || picked.length >= count) continue;
      titles.add(next.title);
      thumbs.add(next.thumb_url);
      picked.push(next);
    }
  }
  return picked;
}

/** "ARC-2002-ACD02-0139-003": some NASA photos have nothing better for a title. They are used last. */
function isCatalogNumber(title: string): boolean {
  return /\d/.test(title) && !/[\p{Ll}\s]/u.test(title.trim());
}

/** Every seventh first, then the ones between. Neighbours in the library are often near-identical shots. */
function spread<T>(items: readonly T[]): T[] {
  const stride = 7;
  const result: T[] = [];
  for (let offset = 0; offset < stride; offset += 1) {
    for (let index = offset; index < items.length; index += stride) result.push(items[index]);
  }
  return result;
}

function take<T>(queue: T[], accept: (item: T) => boolean): T | undefined {
  while (queue.length > 0) {
    const item = queue.shift() as T;
    if (accept(item)) return item;
  }
  return undefined;
}
