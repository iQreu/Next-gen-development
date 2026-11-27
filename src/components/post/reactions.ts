import {
  HandHeart,
  Heart,
  Laugh,
  Lightbulb,
  PartyPopper,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import type { ReactionKind } from "@/lib/types";

export const reactionOrder: ReactionKind[] = [
  "lubie",
  "gratulacje",
  "kocham",
  "inspirujace",
  "haha",
  "wspieram",
];

/**
 * Visual identity of each reaction: an icon in a coloured circle.
 * The two sphere colours carry the most common reactions; the rest use
 * saturated palette tones that read on both light and dark surfaces.
 */
export const reactionStyle: Record<
  ReactionKind,
  { icon: LucideIcon; circle: string; text: string }
> = {
  lubie: { icon: ThumbsUp, circle: "bg-work text-on-work", text: "text-work-text" },
  gratulacje: { icon: PartyPopper, circle: "bg-life text-on-life", text: "text-life-text" },
  kocham: { icon: Heart, circle: "bg-danger text-surface", text: "text-danger" },
  inspirujace: {
    icon: Lightbulb,
    circle: "bg-violet-600 text-white",
    text: "text-violet-700 dark:text-violet-300",
  },
  haha: {
    icon: Laugh,
    circle: "bg-pink-600 text-white",
    text: "text-pink-700 dark:text-pink-300",
  },
  wspieram: {
    icon: HandHeart,
    circle: "bg-lime-700 text-white",
    text: "text-lime-700 dark:text-lime-300",
  },
};

/** Icon in a coloured circle, sized by the caller. */
export function reactionCircleClass(kind: ReactionKind) {
  return `inline-flex shrink-0 items-center justify-center rounded-full ${reactionStyle[kind].circle}`;
}
