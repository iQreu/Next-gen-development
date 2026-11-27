/** A "sphere" tags content as part of work life or private life. */
export type Sphere = "praca" | "zycie";

/** Global mode of the UI: one sphere, or both. */
export type Mode = Sphere | "wszystko";

/**
 * How the current user is related to someone.
 * Kinnect keeps two kinds of ties: friends (life) and connections (work).
 */
export type Relation = "znajomy" | "kontakt" | "oba" | "brak";

export interface User {
  handle: string;
  name: string;
  /** Short professional line shown under the name. */
  headline: string;
  company?: string;
  city: string;
  /** Hue (0-360) used for the initials avatar tint. */
  hue: number;
  online: boolean;
  relation: Relation;
  mutualFriends: number;
  mutualConnections: number;
  openToWork?: boolean;
  hiring?: boolean;
  birthdayToday?: boolean;
  /** One-line personal bio for the life side. */
  bio?: string;
}

export type ReactionKind =
  | "lubie"
  | "gratulacje"
  | "kocham"
  | "inspirujace"
  | "haha"
  | "wspieram";

export type Audience = "publiczny" | "znajomi" | "kontakty";

export interface Comment {
  authorHandle: string;
  text: string;
  time: string;
}

export interface PostEvent {
  kind: "nowa-praca" | "rocznica" | "certyfikat" | "wydarzenie";
  title: string;
}

export interface Post {
  id: string;
  authorHandle: string;
  sphere: Sphere;
  audience: Audience;
  time: string;
  text: string;
  image?: { seed: string; alt: string };
  event?: PostEvent;
  /** Optional group the post was published in. */
  groupSlug?: string;
  reactions: Partial<Record<ReactionKind, number>>;
  comments: Comment[];
  commentCount: number;
  shares: number;
}

export interface Story {
  id: string;
  authorHandle: string;
  sphere: Sphere;
  imageSeed: string;
  seen: boolean;
}

export type WorkMode = "zdalnie" | "hybrydowo" | "stacjonarnie";

export interface Job {
  id: string;
  title: string;
  company: string;
  companyHue: number;
  city: string;
  workMode: WorkMode;
  salary: string;
  posted: string;
  applicants: number;
  level: "junior" | "mid" | "senior" | "lead";
  /** Handles of people the user knows who work there. */
  peopleThere: string[];
  tags: string[];
  summary: string;
  responsibilities: string[];
  easyApply: boolean;
  saved?: boolean;
}

export interface Group {
  slug: string;
  name: string;
  sphere: Sphere;
  members: number;
  hue: number;
  description: string;
  activity: string;
  joined: boolean;
  privacy: "publiczna" | "prywatna";
}

export interface Message {
  /** "me" or a user handle. */
  from: string;
  text: string;
  time: string;
}

export interface Conversation {
  id: string;
  withHandle: string;
  sphere: Sphere;
  unread: number;
  messages: Message[];
}

export interface Notification {
  id: string;
  actorHandle: string;
  text: string;
  time: string;
  sphere: Sphere;
  read: boolean;
  href: string;
}
