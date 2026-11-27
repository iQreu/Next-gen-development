"use client";

import { useSyncExternalStore } from "react";
import type { Group } from "@/lib/types";

/**
 * Client-side membership store shared by /grupy, /grupy/[slug] and /siec,
 * so joining a group on one page is reflected on the others during the session.
 * Mock only: nothing is persisted.
 */
export type MembershipStatus = "joined" | "none" | "requested";

interface MembershipState {
  status: Record<string, MembershipStatus>;
  created: Group[];
}

const initialState: MembershipState = { status: {}, created: [] };
let state = initialState;
const listeners = new Set<() => void>();

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

function emit(next: MembershipState) {
  state = next;
  listeners.forEach((notify) => notify());
}

export function setMembership(slug: string, status: MembershipStatus) {
  emit({ ...state, status: { ...state.status, [slug]: status } });
}

export function addCreatedGroup(group: Group) {
  emit({ ...state, created: [group, ...state.created] });
}

export function statusOf(snapshot: MembershipState, group: Group): MembershipStatus {
  return snapshot.status[group.slug] ?? (group.joined ? "joined" : "none");
}

export function useMembership() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
  return {
    snapshot,
    created: snapshot.created,
    statusOf: (group: Group) => statusOf(snapshot, group),
    /** Member count adjusted for the user's own join/leave in this session. */
    memberCount: (group: Group) => {
      const now = statusOf(snapshot, group) === "joined";
      return group.members + (now && !group.joined ? 1 : 0) - (!now && group.joined ? 1 : 0);
    },
  };
}

/** Toggle helper used by every join button: joined -> none, none -> joined/requested, requested -> none. */
export function nextStatus(group: Group, current: MembershipStatus): MembershipStatus {
  if (current === "joined" || current === "requested") return "none";
  return group.privacy === "prywatna" ? "requested" : "joined";
}
