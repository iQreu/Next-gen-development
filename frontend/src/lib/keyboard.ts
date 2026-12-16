/** True when a key pressed on `target` is text, or a choice in a list, rather than a shortcut. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.matches("textarea, select")) return true;
  return target instanceof HTMLInputElement && !["checkbox", "radio", "button"].includes(target.type);
}

/** For when the focused control disappears: Tab goes on from the beginning of the view. */
export function focusMain() {
  document.getElementById("main")?.focus({ preventScroll: true });
}
