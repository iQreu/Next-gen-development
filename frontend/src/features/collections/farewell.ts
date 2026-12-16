import { useSyncExternalStore } from "react";

/** Name of a collection that has just been deleted. The list says so: the view that did it is gone. */
let deleted: string | null = null;
const listeners = new Set<() => void>();

export function announceDeleted(name: string | null) {
  deleted = name;
  for (const listener of listeners) listener();
}

let forgetting = 0;

/** For an effect of the list: the message is gone when the user comes back later. */
export function forgetDeletedOnLeave(): () => void {
  window.clearTimeout(forgetting);
  return () => {
    // Not at once: Strict Mode stops and restarts the effects of a view it has just shown.
    forgetting = window.setTimeout(() => announceDeleted(null));
  };
}

export function useDeletedName(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => deleted,
    () => null,
  );
}
