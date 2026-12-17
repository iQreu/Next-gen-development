/**
 * Typed client for the ScienceNet backend. Mirrors docs/SPEC.md section 6.
 * Every URL is absolute and built from NEXT_PUBLIC_API_URL.
 */
import { readNdjson } from "./ndjson.ts";

const DEFAULT_API_URL = "http://localhost:8000";

export const API_URL: string = (
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL
).replace(/\/+$/, "");

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

export type ImageSource = "nasa_images" | "apod" | "user";
export type MediaType = "image" | "video";

export interface Image {
  id: number;
  nasa_id: string | null;
  source: ImageSource;
  title: string;
  description: string | null;
  center: string | null;
  photographer: string | null;
  /** ISO 8601 */
  date_created: string | null;
  keywords: string[];
  media_type: MediaType;
  /** Original NASA thumbnail URL. */
  thumb_url: string | null;
  /** Original NASA large image URL. */
  image_url: string | null;
  /**
   * Backend-relative path, e.g. "/api/images/1/file?variant=thumb". Use mediaUrl().
   * SPEC shows a string; typed nullable defensively (the backend schema allows null).
   */
  thumb_src: string | null;
  /** Backend-relative path, e.g. "/api/images/1/file?variant=full". Use mediaUrl(). */
  full_src: string | null;
  is_modified: boolean;
  created_at: string;
  updated_at: string;
}

/** Machine translation into Polish; null when the image has no description. */
export interface ImageTranslation {
  description: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export type SearchSource =
  | "nasa"
  | "database"
  | "database+nasa"
  | "database-fallback";

export interface SearchResponse extends Page<Image> {
  query: string;
  source: SearchSource;
}

export interface Collection {
  id: number;
  name: string;
  description: string | null;
  image_count: number;
  /** thumb_src of the first image, or null. Use mediaUrl(). */
  cover_src: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionDetail extends Collection {
  images: Image[];
}

export interface Health {
  status: "ok";
}

// NDJSON events of GET /api/search/stream
export interface SearchStreamMeta {
  type: "meta";
  query: string;
  source: SearchSource;
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface SearchStreamItem {
  type: "item";
  index: number;
  item: Image;
}

export interface SearchStreamDone {
  type: "done";
  count: number;
}

export interface SearchStreamError {
  type: "error";
  detail: string;
}

export type SearchStreamEvent =
  | SearchStreamMeta
  | SearchStreamItem
  | SearchStreamDone
  | SearchStreamError;

// Request bodies
export interface ImageCreateInput {
  title: string;
  image_url: string;
  thumb_url?: string | null;
  description?: string | null;
  keywords?: string[];
  center?: string | null;
  photographer?: string | null;
  date_created?: string | null;
}

/** Editable fields (PUT = all of them, PATCH = any subset). URLs only for source "user". */
export interface ImageUpdateInput {
  title: string;
  description: string | null;
  keywords: string[];
  center: string | null;
  photographer: string | null;
  date_created: string | null;
  image_url?: string | null;
  thumb_url?: string | null;
}

export type ImagePatchInput = Partial<ImageUpdateInput>;

export interface CollectionInput {
  name: string;
  description?: string | null;
}

export interface ImageListParams {
  page?: number;
  page_size?: number;
  source?: ImageSource | "";
  q?: string;
}

export interface SearchParams {
  q: string;
  page?: number;
  page_size?: number;
  refresh?: boolean;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** The backend answered with a non-2xx status. `detail` comes from FastAPI's {"detail": ...}. */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  /** Per-field problems of a 422, see fieldErrors() in lib/errors. Empty for other errors. */
  readonly issues: readonly ValidationIssue[];

  constructor(status: number, detail: string, issues: readonly ValidationIssue[] = []) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.issues = issues;
  }
}

/** The backend could not be reached at all (connection refused, DNS, CORS, offline). */
export class NetworkError extends Error {
  constructor(message = "Brak połączenia z serwerem API.") {
    super(message);
    this.name = "NetworkError";
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: unknown }).name === "AbortError"
  );
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

const FIELD_LABELS: Record<string, string> = {
  title: "Tytuł",
  description: "Opis",
  keywords: "Słowa kluczowe",
  center: "Ośrodek",
  photographer: "Autor",
  date_created: "Data wykonania",
  image_url: "Adres URL zdjęcia",
  thumb_url: "Adres URL miniatury",
  name: "Nazwa",
  image_id: "Zdjęcie",
  q: "Zapytanie",
  page: "Strona",
  page_size: "Rozmiar strony",
};

/** One entry of FastAPI's 422 `detail` list. */
export interface ValidationIssue {
  loc?: (string | number)[];
  msg?: string;
  type?: string;
  ctx?: Record<string, unknown>;
}

/** Turns FastAPI's `detail` (string or 422 issue list) into one readable message. */
function formatDetail(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const parts = (detail as ValidationIssue[])
      .map((issue) => {
        const field = issue.loc?.[issue.loc.length - 1];
        const label =
          typeof field === "string" ? (FIELD_LABELS[field] ?? field) : null;
        const msg = issue.msg ?? "nieprawidłowa wartość";
        return label ? `${label}: ${msg}` : msg;
      })
      .filter(Boolean);
    if (parts.length) return parts.join("; ");
  }
  return fallback;
}

async function toApiError(response: Response): Promise<ApiError> {
  const fallback = `Serwer zwrócił błąd ${response.status}.`;
  let detail: unknown;
  try {
    const body: unknown = await response.json();
    detail =
      typeof body === "object" && body !== null && "detail" in body
        ? (body as { detail: unknown }).detail
        : undefined;
  } catch {
    detail = undefined;
  }
  const issues = Array.isArray(detail) ? (detail as ValidationIssue[]) : [];
  return new ApiError(response.status, formatDetail(detail, fallback), issues);
}

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

/** Absolute backend URL for an API path ("/api/..."). */
function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Absolute URL for thumb_src / full_src / cover_src. */
export function mediaUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  return apiUrl(src);
}

function withQuery(
  path: string,
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new NetworkError();
  }
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send(path, init);
  return (await response.json()) as T;
}

async function requestVoid(path: string, init?: RequestInit): Promise<void> {
  await send(path, init);
}

function json(body: unknown): string {
  return JSON.stringify(body);
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export function getHealth(signal?: AbortSignal): Promise<Health> {
  return request<Health>("/api/health", { signal });
}

export function search(
  params: SearchParams,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  return request<SearchResponse>(
    withQuery("/api/search", {
      q: params.q,
      page: params.page,
      page_size: params.page_size,
      refresh: params.refresh,
    }),
    { signal },
  );
}

export interface StreamSearchParams {
  q: string;
  page?: number;
  page_size?: number;
}

/**
 * Streams GET /api/search/stream. `onEvent` fires once per NDJSON line, as soon
 * as the line arrives. Resolves when the stream ends. Rejects with
 * NetworkError (unreachable / connection dropped), ApiError (non-2xx before
 * the stream starts) or an AbortError when `signal` aborts.
 */
export async function streamSearch(
  params: StreamSearchParams,
  onEvent: (event: SearchStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const path = withQuery("/api/search/stream", {
    q: params.q,
    page: params.page,
    page_size: params.page_size,
  });
  const response = await send(path, {
    signal,
    headers: { Accept: "application/x-ndjson" },
  });
  if (!response.body) {
    // Very old browsers: no streaming body. Parse the whole payload at once.
    const text = await response.text();
    for (const line of text.split("\n")) {
      if (line.trim()) onEvent(JSON.parse(line) as SearchStreamEvent);
    }
    return;
  }
  try {
    await readNdjson<SearchStreamEvent>(response.body, onEvent);
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    if (error instanceof SyntaxError) {
      throw new ApiError(response.status, "Serwer przesłał nieprawidłowe dane.");
    }
    throw new NetworkError("Połączenie z serwerem zostało przerwane.");
  }
}

export function getApod(date?: string, signal?: AbortSignal): Promise<Image> {
  return request<Image>(withQuery("/api/apod", { date }), { signal });
}

export function listImages(
  params: ImageListParams = {},
  signal?: AbortSignal,
): Promise<Page<Image>> {
  return request<Page<Image>>(
    withQuery("/api/images", {
      page: params.page,
      page_size: params.page_size,
      source: params.source,
      q: params.q?.trim(),
    }),
    { signal },
  );
}

export function getImage(id: number, signal?: AbortSignal): Promise<Image> {
  return request<Image>(`/api/images/${id}`, { signal });
}

/** Only for unedited NASA and APOD images (422 otherwise). The first call can take a few seconds. */
export function getImageTranslation(id: number, signal?: AbortSignal): Promise<ImageTranslation> {
  return request<ImageTranslation>(`/api/images/${id}/translation`, { signal });
}

export function createImage(input: ImageCreateInput): Promise<Image> {
  return request<Image>("/api/images", { method: "POST", body: json(input) });
}

export function replaceImage(id: number, input: ImageUpdateInput): Promise<Image> {
  return request<Image>(`/api/images/${id}`, { method: "PUT", body: json(input) });
}

export function patchImage(id: number, input: ImagePatchInput): Promise<Image> {
  return request<Image>(`/api/images/${id}`, { method: "PATCH", body: json(input) });
}

export function deleteImage(id: number): Promise<void> {
  return requestVoid(`/api/images/${id}`, { method: "DELETE" });
}

export function listCollections(signal?: AbortSignal): Promise<Collection[]> {
  return request<Collection[]>("/api/collections", { signal });
}

export function createCollection(input: CollectionInput): Promise<Collection> {
  return request<Collection>("/api/collections", { method: "POST", body: json(input) });
}

export function getCollection(
  id: number,
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/api/collections/${id}`, { signal });
}

export function updateCollection(
  id: number,
  input: CollectionInput,
): Promise<Collection> {
  return request<Collection>(`/api/collections/${id}`, {
    method: "PUT",
    body: json(input),
  });
}

export function deleteCollection(id: number): Promise<void> {
  return requestVoid(`/api/collections/${id}`, { method: "DELETE" });
}

export function addCollectionItem(
  collectionId: number,
  imageId: number,
): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/api/collections/${collectionId}/items`, {
    method: "POST",
    body: json({ image_id: imageId }),
  });
}

export function removeCollectionItem(
  collectionId: number,
  imageId: number,
): Promise<void> {
  return requestVoid(`/api/collections/${collectionId}/items/${imageId}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// TanStack Query keys
// ---------------------------------------------------------------------------

export const queryKeys = {
  health: ["health"] as const,
  apod: (date?: string) => ["apod", date ?? "today"] as const,
  apodAll: ["apod"] as const,
  images: ["images"] as const,
  imageLists: ["images", "list"] as const,
  imageList: (params: Required<ImageListParams>) =>
    ["images", "list", params] as const,
  image: (id: number) => ["images", "detail", id] as const,
  /** By time of change too: new data from NASA needs a new translation. */
  translation: (image: Pick<Image, "id" | "updated_at">) => ["translations", image.id, image.updated_at] as const,
  collections: ["collections"] as const,
  collectionList: ["collections", "list"] as const,
  collection: (id: number) => ["collections", "detail", id] as const,
};
