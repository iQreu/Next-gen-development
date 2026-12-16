/** Every collection has its own glass pencil, picked by id. */

export interface Pencil {
  /** 0-5 */
  index: number;
  /** CSS colour that follows the light: the plain pencil on glass, a lighter one in the dark room. */
  color: string;
  /** Polish colour name, for text that must not rely on the colour itself. */
  name: string;
}

const NAMES = ["niebieski", "malinowy", "ochra", "zielony", "fioletowy", "morski"] as const;

export const PENCIL_COUNT = NAMES.length;

export function collectionPencil(collectionId: number): Pencil {
  const index = ((collectionId % PENCIL_COUNT) + PENCIL_COUNT) % PENCIL_COUNT;
  return { index, color: `var(--pencil-${index})`, name: NAMES[index] };
}
