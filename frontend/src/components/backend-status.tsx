"use client";

import { useQuery } from "@tanstack/react-query";
import { API_URL, NetworkError, getHealth, queryKeys } from "@/lib/api";

/** Slim banner under the header while the backend cannot be reached. */
export function BackendStatus() {
  const health = useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    refetchInterval: (query) => (query.state.status === "error" ? 10_000 : 60_000),
    refetchOnWindowFocus: true,
  });

  if (!(health.error instanceof NetworkError)) return null;

  return (
    <div role="status" className="border-b border-halpha/40 bg-plate">
      <div className="mx-auto flex max-w-[80rem] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-small sm:px-6">
        <span className="inline-block h-2 w-2 rounded-full bg-halpha" aria-hidden="true" />
        <span>
          Brak połączenia z API pod adresem <span className="font-bold">{API_URL}</span>. Dane nie będą się
          wczytywać, dopóki backend nie odpowie.
        </span>
        <button
          type="button"
          className="text-small font-bold text-sodium underline underline-offset-2"
          onClick={() => void health.refetch()}
          disabled={health.isFetching}
        >
          {health.isFetching ? "Sprawdzanie…" : "Sprawdź ponownie"}
        </button>
      </div>
    </div>
  );
}
