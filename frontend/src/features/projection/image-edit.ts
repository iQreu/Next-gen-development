import type { Image, ImagePatchInput } from "../../lib/api.ts";
import { dateInputToIso, emptyToNull, isoToDateInput, parseKeywords } from "../../lib/form-values.ts";
import { isHttpUrl } from "../../lib/format.ts";

/** What the inputs of the edit form hold. */
export interface EditValues {
  title: string;
  description: string;
  keywords: string;
  center: string;
  photographer: string;
  date: string;
  image_url: string;
  thumb_url: string;
}

export type EditErrors = Partial<Record<keyof EditValues, string>>;

export function editValues(image: Image): EditValues {
  return {
    title: image.title,
    description: image.description ?? "",
    keywords: image.keywords.join(", "),
    center: image.center ?? "",
    photographer: image.photographer ?? "",
    date: isoToDateInput(image.date_created),
    image_url: image.image_url ?? "",
    thumb_url: image.thumb_url ?? "",
  };
}

const URL_ERROR = "Adres musi zaczynać się od http:// lub https://.";

export function validateEdit(values: EditValues, isUserImage: boolean): EditErrors {
  const errors: EditErrors = {};
  const title = values.title.trim();
  if (!title) errors.title = "Wpisz tytuł.";
  else if (title.length > 300) errors.title = `Tytuł może mieć najwyżej 300 znaków, ten ma ${title.length}.`;
  if (isUserImage) {
    if (!values.image_url.trim()) errors.image_url = "Wpisz adres zdjęcia.";
    else if (!isHttpUrl(values.image_url.trim())) errors.image_url = URL_ERROR;
    if (values.thumb_url.trim() && !isHttpUrl(values.thumb_url.trim())) errors.thumb_url = URL_ERROR;
  }
  return errors;
}

/** Answers of the server by the names of the inputs. What no input is responsible for is left out. */
export function toEditErrors({ date_created, ...rest }: Record<string, string>): EditErrors {
  const errors: EditErrors = { ...(date_created && { date: date_created }) };
  for (const key of ["title", "description", "keywords", "center", "photographer", "image_url", "thumb_url"] as const) {
    if (rest[key]) errors[key] = rest[key];
  }
  return errors;
}

/**
 * PATCH body with only what the user changed. `before` is what the form
 * started from, not the current image: a copy refreshed in the meantime must
 * not be reverted, and an untouched field is never sent even when the form
 * cannot show it exactly (a time of day, a keyword with a comma).
 */
export function editPatch(before: EditValues, after: EditValues, isUserImage: boolean): ImagePatchInput {
  const patch: ImagePatchInput = {};
  const changed = (key: keyof EditValues) => after[key].trim() !== before[key].trim();
  if (changed("title")) patch.title = after.title.trim();
  if (changed("description")) patch.description = emptyToNull(after.description);
  if (changed("keywords")) patch.keywords = parseKeywords(after.keywords);
  if (changed("center")) patch.center = emptyToNull(after.center);
  if (changed("photographer")) patch.photographer = emptyToNull(after.photographer);
  if (changed("date")) patch.date_created = dateInputToIso(after.date);
  if (isUserImage) {
    if (changed("image_url")) patch.image_url = emptyToNull(after.image_url);
    if (changed("thumb_url")) patch.thumb_url = emptyToNull(after.thumb_url);
  }
  return patch;
}
