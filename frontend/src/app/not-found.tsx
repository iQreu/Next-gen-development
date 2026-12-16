import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export const metadata: Metadata = { title: "Nie ma takiej strony" };

export default function NotFound() {
  return (
    <EmptyState
      page
      title="Nie ma takiej strony"
      action={
        <ButtonLink href="/" variant="primary" icon="search">
          Przejdź do wyszukiwarki
        </ButtonLink>
      }
    >
      <p>Adres jest nieprawidłowy albo strona została usunięta.</p>
    </EmptyState>
  );
}
