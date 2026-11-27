"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { Post, User } from "@/lib/types";
import type { Profile } from "@/lib/profile-data";
import { useMode } from "@/components/mode";
import { Overview } from "./overview";
import { PeopleTab } from "./people-tab";
import { PhotoGallery } from "./photo-gallery";
import { PostsTab } from "./posts-tab";

const tabs = [
  { id: "przeglad", label: "Przegląd" },
  { id: "posty", label: "Posty" },
  { id: "zdjecia", label: "Zdjęcia" },
  { id: "ludzie", label: "Ludzie" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function ProfileTabs({
  user,
  profile,
  posts,
  friends,
  contacts,
  isMe,
}: {
  user: User;
  profile: Profile;
  posts: Post[];
  friends: User[];
  contacts: User[];
  isMe: boolean;
}) {
  const { shows } = useMode();
  const [selected, setSelected] = useState<TabId>("przeglad");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const firstName = user.name.split(" ")[0] ?? user.name;
  const featured = posts.find((p) => p.id === profile.featuredPostId);

  const counts: Partial<Record<TabId, number>> = {
    posty: posts.filter((p) => shows(p.sphere)).length,
    zdjecia: profile.photos.filter((p) => shows(p.sphere)).length,
  };

  function select(id: TabId, focus = false) {
    setSelected(id);
    if (focus) tabRefs.current[id]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((t) => t.id === selected);
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    select(tabs[next]!.id, true);
  }

  return (
    <div className="mt-5">
      <div
        role="tablist"
        aria-label="Sekcje profilu"
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {tabs.map(({ id, label }) => {
          const active = id === selected;
          const count = counts[id];
          return (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node;
              }}
              id={`profil-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`profil-panel-${id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => select(id)}
              className={`relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium transition-colors sm:px-4 ${
                active ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {label}
              {count !== undefined && <span className="text-muted tabular-nums">{count}</span>}
              {active && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-accent" />}
            </button>
          );
        })}
      </div>

      {tabs.map(({ id }) => (
        <div
          key={id}
          id={`profil-panel-${id}`}
          role="tabpanel"
          aria-labelledby={`profil-tab-${id}`}
          tabIndex={0}
          hidden={id !== selected}
          className="mt-5 rounded-panel"
        >
          {id === "przeglad" && (
            <Overview
              user={user}
              profile={profile}
              featured={featured}
              isMe={isMe}
              onShowPhotos={() => select("zdjecia", true)}
            />
          )}
          {id === "posty" && (
            <PostsTab
              posts={posts}
              featuredId={profile.featuredPostId}
              firstName={firstName}
              gender={profile.gender}
              isMe={isMe}
            />
          )}
          {id === "zdjecia" && <PhotoGallery photos={profile.photos} firstName={firstName} isMe={isMe} />}
          {id === "ludzie" && (
            <PeopleTab
              friends={friends}
              contacts={contacts}
              friendsCount={profile.friendsCount}
              contactsCount={profile.contactsCount}
              isMe={isMe}
            />
          )}
        </div>
      ))}
    </div>
  );
}
