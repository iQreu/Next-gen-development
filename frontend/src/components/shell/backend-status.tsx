"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { API_URL, NetworkError, getHealth, queryKeys } from "@/lib/api";

/** Strip under the header while the backend cannot be reached. */
export function BackendStatus() {
  const health = useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    refetchInterval: (query) => (query.state.status === "error" ? 10_000 : 60_000),
    refetchOnWindowFocus: true,
  });

  return (
    // Always in the page, so screen readers hear the message when it appears.
    <div role="status">
      {health.error instanceof NetworkError && (
        <div className="backend-strip">
          <Icon name="alert" className="text-danger" />
          <p>
            Serwer <span className="[overflow-wrap:anywhere]">{API_URL}</span> nie odpowiada. Bez niego nie wczytamy
            zdjęć.
          </p>
          <Button size="sm" onClick={() => void health.refetch()} pending={health.isFetching && "Sprawdzanie…"}>
            Sprawdź teraz
          </Button>
        </div>
      )}
    </div>
  );
}
