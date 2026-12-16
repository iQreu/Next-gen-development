"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Dialog } from "@/components/dialog";
import { FormSkeleton } from "@/components/form-fields";
import { ImageGrid, ImageTile, TileSkeletons } from "@/components/image-tile";
import { EmptyState, ErrorState } from "@/components/states";
import { listImages, queryKeys, type ImageSource } from "@/lib/api";
import { cn } from "@/lib/cn";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";

// The create form is only needed after a click, so it ships in its own chunk.
const ImageCreateForm = dynamic(() => import("@/components/image-create-form"), {
  loading: () => <FormSkeleton rows={5} />,
});

const PAGE_SIZE = 24;

const SOURCE_OPTIONS: Array<{ value: ImageSource | ""; label: string }> = [
  { value: "", label: "Wszystkie" },
  { value: "nasa_images", label: "Wyszukiwarka NASA" },
  { value: "apod", label: "Zdjęcia dnia" },
  { value: "user", label: "Twoje wpisy" },
];

export function LibraryView() {
  const router = useRouter();
  const groupName = useId();
  const filterId = useId();
  const listTop = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<ImageSource | "">("");
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim(), 300);
  const [createOpen, setCreateOpen] = useState(false);

  // The page resets whenever the filters change, without an extra effect.
  const filterKey = `${source}|${q}`;
  const [paging, setPaging] = useState({ filterKey, page: 1 });
  const page = paging.filterKey === filterKey ? paging.page : 1;

  const params = { page, page_size: PAGE_SIZE, source, q };
  const list = useQuery({
    queryKey: queryKeys.imageList(params),
    queryFn: ({ signal }) => listImages(params, signal),
    placeholderData: keepPreviousData,
  });

  const goToPage = (next: number) => {
    setPaging({ filterKey, page: next });
    listTop.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const filtersActive = source !== "" || q !== "";
  const data = list.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-h1 font-light tracking-[-0.01em] sm:text-display">Biblioteka</h1>
          <p className="mt-3 max-w-[60ch] text-lead text-mist">
            Wszystko, co trafiło do bazy: wyniki wyszukiwań, zdjęcia dnia i Twoje własne wpisy.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          Dodaj zdjęcie
        </button>
      </header>

      <div className="mt-10 flex flex-wrap items-end gap-x-10 gap-y-6">
        <fieldset>
          <legend className="text-small font-bold">Źródło</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {SOURCE_OPTIONS.map((option) => (
              <label
                key={option.value || "all"}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-1.5 text-small transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sodium",
                  source === option.value
                    ? "border-sodium bg-sodium font-bold text-night"
                    : "border-edge text-paper hover:border-paper",
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={option.value}
                  checked={source === option.value}
                  onChange={() => setSource(option.value)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="w-full max-w-sm">
          <label htmlFor={filterId} className="block text-small font-bold">
            Szukaj w tytułach i opisach
          </label>
          <input
            id={filterId}
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={200}
            placeholder="np. galaxy"
            autoComplete="off"
            className="field mt-1.5"
          />
        </div>
      </div>

      <div ref={listTop} className="scroll-mt-24 pt-8">
        <p role="status" className="min-h-6 text-small text-mist">
          {data
            ? `${countLabel(data.total, IMAGE_FORMS)}${filtersActive ? " pasuje do filtrów" : " w bazie"}`
            : list.isPending
              ? "Wczytywanie biblioteki…"
              : null}
        </p>

        {list.isError && !data ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : data && data.total === 0 ? (
          filtersActive ? (
            <EmptyState
              className="mt-4"
              title="Nic nie pasuje do filtrów"
              action={
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    setSource("");
                    setText("");
                  }}
                >
                  Wyczyść filtry
                </button>
              }
            >
              Zmień źródło albo wpisz inne słowo.
            </EmptyState>
          ) : (
            <EmptyState
              className="mt-4"
              title="Biblioteka jest pusta"
              action={
                <Link href="/" className="btn btn-quiet">
                  Przejdź do wyszukiwarki
                </Link>
              }
            >
              Wyszukaj coś na stronie głównej, a wyniki zapiszą się tutaj. Możesz też dodać własne zdjęcie.
            </EmptyState>
          )
        ) : (
          <>
            {list.isError && data && (
              <ErrorState error={list.error} compact onRetry={() => void list.refetch()} />
            )}
            <div aria-busy={list.isFetching} className={cn("mt-4 transition-opacity", list.isPlaceholderData && "opacity-60")}>
              <ImageGrid label="Zdjęcia w bibliotece">
                {data ? data.items.map((image) => <ImageTile key={image.id} image={image} showSource />) : <TileSkeletons count={12} />}
              </ImageGrid>
            </div>
            {data && totalPages > 1 && (
              <nav aria-label="Strony biblioteki" className="mt-12 flex items-center justify-between gap-4">
                <button type="button" className="btn btn-quiet" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
                  Poprzednia strona
                </button>
                <p className="text-small text-mist">
                  Strona {page} z {totalPages}
                </p>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={!data.has_more || list.isPlaceholderData}
                  onClick={() => goToPage(page + 1)}
                >
                  Następna strona
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Dodaj własne zdjęcie"
        description="Zdjęcie trafi do bazy jako Twój wpis. Podaj publiczny adres pliku JPG lub PNG."
        size="lg"
      >
        <ImageCreateForm
          onCancel={() => setCreateOpen(false)}
          onCreated={(image) => {
            setCreateOpen(false);
            router.push(`/image/${image.id}`);
          }}
        />
      </Dialog>
    </>
  );
}
