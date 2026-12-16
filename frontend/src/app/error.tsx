"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert">
      <EmptyState
        page
        title="Ten widok przestał działać"
        action={
          <>
            <Button variant="primary" icon="refresh" onClick={reset}>
              Otwórz ponownie
            </Button>
            <ButtonLink href="/">Przejdź do wyszukiwarki</ButtonLink>
          </>
        }
      >
        <p>To błąd aplikacji, nie Twój. Zapisane zdjęcia i kolekcje są bezpieczne.</p>
        {error.digest && <p className="type-narrow mt-2 text-sm">Kod błędu: {error.digest}</p>}
      </EmptyState>
    </div>
  );
}
