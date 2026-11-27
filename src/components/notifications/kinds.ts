import {
  AtSign,
  Award,
  Bell,
  Briefcase,
  Cake,
  Calendar,
  Eye,
  MessageCircle,
  MessageSquareText,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { Notification } from "@/lib/types";

export type NotificationKind =
  | "wiadomosc"
  | "urodziny"
  | "oznaczenie"
  | "komentarz"
  | "wyswietlenie"
  | "umiejetnosc"
  | "wydarzenie"
  | "zaproszenie"
  | "oferta"
  | "inne";

export type Category = "wiadomosci" | "zaproszenia" | "oferty" | "urodziny" | "komentarze";

export const categories: { id: Category; label: string; description: string }[] = [
  { id: "wiadomosci", label: "Wiadomości", description: "Nowe wiadomości od znajomych i rekruterów" },
  { id: "zaproszenia", label: "Zaproszenia", description: "Do znajomych, do kontaktów i na wydarzenia" },
  { id: "oferty", label: "Oferty pracy", description: "Nowe oferty od firm z Twojej sieci" },
  { id: "urodziny", label: "Urodziny", description: "Przypomnienia o urodzinach znajomych" },
  { id: "komentarze", label: "Komentarze", description: "Komentarze i oznaczenia w postach" },
];

export const kindMeta: Record<
  NotificationKind,
  { icon: LucideIcon; label: string; category?: Category }
> = {
  wiadomosc: { icon: MessageCircle, label: "wiadomości", category: "wiadomosci" },
  urodziny: { icon: Cake, label: "urodziny", category: "urodziny" },
  oznaczenie: { icon: AtSign, label: "oznaczenia", category: "komentarze" },
  komentarz: { icon: MessageSquareText, label: "komentarze", category: "komentarze" },
  wyswietlenie: { icon: Eye, label: "wyświetlenia profilu" },
  umiejetnosc: { icon: Award, label: "potwierdzenia umiejętności" },
  wydarzenie: { icon: Calendar, label: "zaproszenia na wydarzenia", category: "zaproszenia" },
  zaproszenie: { icon: UserPlus, label: "zaproszenia do sieci", category: "zaproszenia" },
  oferta: { icon: Briefcase, label: "oferty pracy", category: "oferty" },
  inne: { icon: Bell, label: "inne powiadomienia" },
};

/** The mock data has no type field, so the kind is read from the text. Order matters. */
const rules: [RegExp, NotificationKind][] = [
  [/wiadomoś/i, "wiadomosc"],
  [/urodziny/i, "urodziny"],
  [/oznaczył/i, "oznaczenie"],
  [/skomentował/i, "komentarz"],
  [/wyświetlił/i, "wyswietlenie"],
  [/potwierdził/i, "umiejetnosc"],
  [/wydarzenie/i, "wydarzenie"],
  [/zaprasza|zaprosił/i, "zaproszenie"],
  [/ofert/i, "oferta"],
];

export function kindOf(notification: Notification): NotificationKind {
  return rules.find(([pattern]) => pattern.test(notification.text))?.[1] ?? "inne";
}

/** "9 min" becomes "9 min temu", words like "wczoraj" stay as they are. */
export function relativeTime(time: string) {
  return /\d/.test(time) ? `${time} temu` : time;
}

export function pluralNotifications(count: number) {
  if (count === 1) return "powiadomienie";
  const last = count % 10;
  const lastTwo = count % 100;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return "powiadomienia";
  return "powiadomień";
}
