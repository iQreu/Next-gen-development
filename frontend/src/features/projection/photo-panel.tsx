"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { PencilSwatch } from "@/components/ui/pencil-mark";
import { deleteImage, getImageTranslation, queryKeys, type Image } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatDate, isHttpUrl, plainText } from "@/lib/format";
import { forgetDeletedImage, refreshImageLists } from "@/lib/image-cache";
import { returnToSlide } from "@/lib/navigation";
import { centerLabel, descriptionView, excerpt, filmPage, linkify, nasaPage, siteName, titleSize } from "./caption";
import styles from "./projection.module.css";

const ImageEditSheet = dynamic(() => import("./image-edit-sheet"));
const AddToCollectionDialog = dynamic(() => import("@/features/collections/add-to-collection-dialog"));

interface PhotoPanelProps {
  image: Image;
  titleId: string;
  /** Pixels of the large file, once known. */
  size: { width: number; height: number } | null;
  outdated: boolean;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  /** The photo beside this one, for a place in the list once this one is deleted. */
  beside: number | null;
  returnHref: string;
  onDeleted: (image: Image) => void;
}

export function PhotoPanel(props: PhotoPanelProps) {
  const { image, titleId, size, error, onRetry, retrying } = props;
  const film = image.media_type === "video" && image.image_url && isHttpUrl(image.image_url) ? image.image_url : null;
  const lang = languageOf(image);

  return (
    <div className={styles.panel}>
      <header className={styles.head}>
        <PhotoTitle image={image} id={titleId} />
        {film && (
          <div className={styles.film}>
            <a href={filmPage(film)} target="_blank" rel="noopener noreferrer" className="btn btn-primary" data-size="lg">
              <Icon name="play" />
              Obejrzyj film ({siteName(film)})
            </a>
            <p>To film, na ekranie widać jeden kadr. Otworzy się w nowej karcie.</p>
          </div>
        )}
        {error !== null && (
          <div role="alert" className={styles.stale}>
            <p>{errorMessage(error)} To kopia z tej wizyty, może być nieaktualna.</p>
            <Button size="sm" icon="refresh" onClick={onRetry} pending={retrying && "Wczytywanie…"}>
              Odśwież
            </Button>
          </div>
        )}
        <Actions {...props} />
      </header>
      <div className={styles.body}>
        <Description image={image} lang={lang} offline={error !== null} />
        <Keywords keywords={image.keywords.filter((keyword) => !sameText(keyword, image.title))} lang={lang} />
        <Provenance image={image} size={size} isFilm={film !== null} />
      </div>
    </div>
  );
}

/** NASA writes in English; once edited, the language is anyone's guess. */
const languageOf = (image: Image) => (image.source !== "user" && !image.is_modified ? "en" : undefined);

/** Title and caption. Also shown alone while the rest of the projection is on its way. */
export function PhotoTitle({ image, id }: { image: Image; id?: string }) {
  return (
    <>
      <h1 id={id} lang={languageOf(image)} className={styles.title} data-size={titleSize(image.title)}>
        {image.title}
      </h1>
      <Caption image={image} />
    </>
  );
}

/** Some NASA entries repeat the title as the description and even as a keyword. */
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** When, where and by whom, set like the print on a slide mount. */
function Caption({ image }: { image: Image }) {
  const date = formatDate(image.date_created);
  const center = centerLabel(image.center);
  const photographer = image.photographer?.trim();
  return (
    <div className={styles.caption}>
      {date ? (
        <p className={styles.date}>
          <time dateTime={image.date_created ?? undefined}>{date}</time>
        </p>
      ) : (
        <p>Bez daty</p>
      )}
      {center && <p>{center}</p>}
      {photographer && photographer !== image.center && <p>Fot. {photographer}</p>}
      {image.is_modified && (
        <p className={styles.modified}>
          <PencilSwatch color="var(--pencil)" size={18} />
          <span>Dane poprawione ręcznie. Ponowne pobranie z NASA ich nie nadpisze.</span>
        </p>
      )}
    </div>
  );
}

/** English descriptions appear at once and turn Polish when the translation arrives. */
function Description({ image, lang, offline }: { image: Image; lang?: string; offline: boolean }) {
  const [open, setOpen] = useState(false);
  const [wantsOriginal, setWantsOriginal] = useState(false);
  const original = plainText(image.description);
  const repeatsTitle = sameText(original, image.title);
  const translation = useQuery({
    queryKey: queryKeys.translation(image),
    queryFn: ({ signal }) => getImageTranslation(image.id, signal),
    enabled: lang === "en" && original !== "" && !repeatsTitle && !offline,
    staleTime: Infinity,
  });
  const view = descriptionView({
    original,
    lang,
    translation: translation.data?.description ?? null,
    wantsOriginal,
  });
  const { text } = view;
  const short = excerpt(text);

  if (!original) return <p className="text-fg-soft">To zdjęcie nie ma opisu.</p>;
  if (repeatsTitle) return <p className="text-fg-soft">Opis powtarza tylko tytuł zdjęcia.</p>;
  return (
    <div>
      <div className={styles.translation}>
        <p role="status">
          {translation.isFetching
            ? "Tłumaczenie opisu na polski…"
            : translation.isError
              ? `Opis jest po angielsku. ${errorMessage(translation.error)}`
              : view.translated && (wantsOriginal ? "Oryginalny opis z NASA." : "Tłumaczenie maszynowe, może zawierać błędy.")}
        </p>
        {view.translated && (
          <Button size="sm" onClick={() => setWantsOriginal(!wantsOriginal)}>
            {wantsOriginal ? "Pokaż tłumaczenie" : "Pokaż oryginał"}
          </Button>
        )}
        {translation.isError && !translation.isFetching && (
          <Button size="sm" icon="refresh" onClick={() => void translation.refetch()}>
            Przetłumacz ponownie
          </Button>
        )}
      </div>
      <p lang={view.lang} className={styles.description}>
        {linkify(short !== null && !open ? short : text).map((part, index) =>
          part.href ? (
            <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="link">
              {part.text}
            </a>
          ) : (
            part.text
          ),
        )}
      </p>
      {short !== null && (
        <Button size="sm" className="mt-4" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Zwiń opis" : "Czytaj cały opis"}
        </Button>
      )}
    </div>
  );
}

const KEYWORDS_SHOWN = 16;

function Keywords({ keywords, lang }: { keywords: string[]; lang?: string }) {
  const [all, setAll] = useState(false);
  // One over the limit is shown rather than replaced by a button.
  const shown = all || keywords.length <= KEYWORDS_SHOWN + 1 ? keywords : keywords.slice(0, KEYWORDS_SHOWN);
  if (keywords.length === 0) return null;
  return (
    <section>
      <h2 className={styles.subhead}>Szukaj podobnych</h2>
      <ul lang={lang} className={styles.keywords}>
        {shown.map((keyword, index) => (
          <li key={`${index}-${keyword}`}>
            <Link href={`/?q=${encodeURIComponent(keyword)}`} className="link">
              {keyword}
            </Link>
          </li>
        ))}
      </ul>
      {shown.length < keywords.length && (
        <Button size="sm" className="mt-3" onClick={() => setAll(true)}>
          Pokaż wszystkie hasła ({keywords.length})
        </Button>
      )}
    </section>
  );
}

const pixels = (size: { width: number; height: number }) => `${size.width}\u00a0×\u00a0${size.height}\u00a0pikseli`;

/** Where the photo comes from, told in sentences. */
function Provenance({ image, size, isFilm }: { image: Image; size: PhotoPanelProps["size"]; isFilm: boolean }) {
  const page = nasaPage(image);
  const original = !isFilm && image.image_url && isHttpUrl(image.image_url) ? image.image_url : null;
  const added = formatDate(image.created_at);
  const apodDate = formatDate(image.date_created);
  return (
    <section className={styles.provenance}>
      <h2 className={styles.subhead}>Skąd to zdjęcie</h2>
      {image.source === "nasa_images" && (
        <p>
          Z archiwum zdjęć NASA
          {page && (
            <>
              , numer{" "}
              <External href={page} hint="strona zdjęcia w archiwum NASA">
                {image.nasa_id}
              </External>
            </>
          )}
          .
        </p>
      )}
      {image.source === "apod" && (
        <p>
          {page ? (
            <External href={page} hint="strona APOD">
              Astronomiczne zdjęcie dnia NASA
            </External>
          ) : (
            "Astronomiczne zdjęcie dnia NASA"
          )}
          {apodDate && ` z ${apodDate}`}.
        </p>
      )}
      {image.source === "user" && <p>Twój wpis{added && `, dodany ${added}`}.</p>}
      {original && (
        <p>
          <External href={original}>Otwórz oryginalny plik</External>
          {image.source === "user" && ` z ${siteName(original)}`}
          {size && `, ${pixels(size)}`}.
        </p>
      )}
    </section>
  );
}

function External({ href, hint, children }: { href: string; hint?: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link">
      {children}
      <span className="sr-only"> ({hint ? `${hint}, ` : ""}nowa karta)</span>
    </a>
  );
}

type Task = "edit" | "collection" | "delete" | null;

function Actions({ image, outdated, beside, returnHref, onDeleted }: PhotoPanelProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [task, setTask] = useState<Task>(null);
  const [status, setStatus] = useState("");

  // Transient: a hidden route must not come back with a dialog or an old message.
  useLayoutEffect(
    () => () => {
      setTask(null);
      setStatus("");
    },
    [],
  );

  const removal = useMutation({
    mutationFn: () => deleteImage(image.id),
    onSuccess: () => {
      setTask(null);
      onDeleted(image);
      // Leave first: the projection must not refetch the photo that is gone.
      // Replace: Back must not lead to it either.
      if (beside !== null) returnToSlide(beside, returnHref);
      router.replace(returnHref, { scroll: false });
      forgetDeletedImage(queryClient, image.id);
      refreshImageLists(queryClient);
    },
  });

  const start = (nextTask: Task) => {
    setStatus("");
    setTask(nextTask);
  };
  const gone = removal.isSuccess;

  return (
    <div>
      <div className={styles.actions}>
        <Button icon="collection" onClick={() => start("collection")} disabled={gone}>
          Dodaj do kolekcji
        </Button>
        <Button
          icon="edit"
          onClick={() => start("edit")}
          // A cached copy may be older than the last edit, so it is no base for a new one.
          disabled={outdated || gone}
          title={outdated ? "Edycja będzie możliwa po wczytaniu aktualnych danych" : undefined}
        >
          Edytuj
        </Button>
        <Button variant="plain" className="text-danger" icon="trash" onClick={() => start("delete")} disabled={gone}>
          Usuń
        </Button>
      </div>
      <p role="status" className={styles.status}>
        {status}
      </p>

      {/* Own boundary: while the code loads, the projection must not fall back to its placeholder. */}
      <Suspense fallback={null}>
        {task === "edit" && (
          <ImageEditSheet
            image={image}
            onClose={() => setTask(null)}
            onSaved={() => {
              setTask(null);
              setStatus("Zmiany zapisane.");
            }}
          />
        )}
        {task === "collection" && <AddToCollectionDialog open images={[image]} onClose={() => setTask(null)} />}
      </Suspense>
      <ConfirmDialog
        open={task === "delete"}
        title="Usunąć to zdjęcie?"
        message={
          <p>
            „{image.title}” zniknie z bazy i ze wszystkich kolekcji. Tego nie da się cofnąć.
          </p>
        }
        confirmLabel="Usuń zdjęcie"
        pendingLabel="Usuwanie…"
        pending={removal.isPending}
        error={removal.isError ? errorMessage(removal.error) : null}
        onConfirm={() => removal.mutate()}
        onCancel={() => {
          removal.reset();
          setTask(null);
        }}
      />
    </div>
  );
}
