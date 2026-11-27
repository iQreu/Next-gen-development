import type { Conversation, Notification, Sphere } from "./types";
import { conversations, notifications } from "./data";

/*
 * Extra mock data for the inbox (/wiadomosci) and notifications (/powiadomienia).
 * Everything here is read-only and builds on data.ts. Extra items carry no unread
 * state, so the badges in the top navigation (computed from data.ts) stay correct.
 */

const extraConversations: Conversation[] = [
  {
    id: "c6",
    withHandle: "natalia-wrobel",
    sphere: "zycie",
    unread: 0,
    messages: [
      { from: "natalia-wrobel", text: "Hej! Parapetówka w sobotę o 19:00, wpadniesz?", time: "wczoraj, 20:02" },
      { from: "natalia-wrobel", text: "Możesz przyjść z osobą towarzyszącą, kartony robią za krzesła.", time: "wczoraj, 20:03" },
      { from: "me", text: "Jasne, będę! Przynieść coś?", time: "wczoraj, 20:15" },
      { from: "natalia-wrobel", text: "Tylko dobry humor. I może zatyczki do uszu na tę trąbkę.", time: "wczoraj, 20:16" },
    ],
  },
  {
    id: "c7",
    withHandle: "tomasz-wierzbicki",
    sphere: "zycie",
    unread: 0,
    messages: [
      { from: "tomasz-wierzbicki", text: "Koty znowu zrzuciły kubek z biurka. Twój kurs ceramiki właśnie zyskał klienta.", time: "wczoraj, 9:30" },
      { from: "me", text: "Przyjmuję zamówienia, ale ucho dorobię za miesiąc.", time: "wczoraj, 9:41" },
    ],
  },
  {
    id: "c8",
    withHandle: "zofia-mazur",
    sphere: "praca",
    unread: 0,
    messages: [
      { from: "zofia-mazur", text: "Dzień dobry, budujemy panel dla operatorów farm wiatrowych i szukamy osoby, która poukłada go od strony UX.", time: "pon., 14:20" },
      { from: "zofia-mazur", text: "Na razie to konsultacja, ale może z tego wyrosnąć etat. Byłaby Pani zainteresowana?", time: "pon., 14:21" },
      { from: "me", text: "Dzień dobry, brzmi ciekawie. Wrócę z odpowiedzią do końca tygodnia.", time: "pon., 16:05" },
    ],
  },
];

/** Order of the inbox, most recent activity first. */
const inboxOrder = ["c1", "c2", "c6", "c3", "c7", "c4", "c8", "c5"];

const allConversations = [...conversations, ...extraConversations];

export const inboxConversations: Conversation[] = inboxOrder
  .map((id) => allConversations.find((c) => c.id === id))
  .filter((c): c is Conversation => Boolean(c));

/** When someone was last active, for people who are offline right now. */
export const lastSeen: Record<string, string> = {
  "ola-nowak": "25 min temu",
  "zofia-mazur": "2 godz. temu",
  "natalia-wrobel": "wczoraj",
  "adam-krol": "3 godz. temu",
  "michal-jasinski": "wczoraj",
  "bartek-wojcik": "40 min temu",
};

/** Short canned replies the other person "types back" after you send a message. */
export const cannedReplies: Record<string, string[]> = {
  "ola-nowak": [
    "Super, dziękuję! Czy czwartek o 10:00 by Ci pasował?",
    "Jasne, jeszcze dziś podeślę opis roli i widełki.",
  ],
  "kuba-lis": ["Haha, to do soboty! Weź coś ciepłego, wieczorem wieje.", "Będzie kiełbasa i gitara, nic więcej nie trzeba."],
  "piotr-zielinski": ["Dzięki, dam znać, jak przejdzie review.", "Okej, to widzimy się na standupie."],
  "julia-sikora": ["Super, to widzimy się na miejscu!", "Biorę magnezję, Ty kawę."],
  "ewa-dabrowska": ["Jasne, wysyłam dokument jeszcze dziś.", "Chętnie, wpisz się w kalendarz na przyszły tydzień."],
  "natalia-wrobel": ["Hurra, liczę na Ciebie!", "Dam znać, czy trąbka też przyjdzie."],
  "tomasz-wierzbicki": ["Trzymam za słowo. Koty już czekają.", "Haha, to zamawiam dwa, jeden na zapas."],
  "zofia-mazur": ["Dziękuję, czekam na odpowiedź.", "Świetnie, przygotuję krótki brief."],
};

export const fallbackReplies: Record<Sphere, string[]> = {
  praca: ["Dziękuję za wiadomość, odpiszę szerzej po spotkaniu.", "Jasne, wrócę do tematu jutro."],
  zycie: ["Haha, jasne! Odezwę się wieczorem.", "No pewnie, daj znać, jak coś."],
};

export const quickReplies = ["Chętnie porozmawiam", "Proszę o więcej szczegółów", "Dziękuję, nie teraz"];

export const quickEmoji: { emoji: string; label: string }[] = [
  { emoji: "❤️", label: "serce" },
  { emoji: "😂", label: "śmiech" },
  { emoji: "👍", label: "kciuk w górę" },
  { emoji: "🎉", label: "konfetti" },
  { emoji: "😮", label: "zaskoczenie" },
  { emoji: "🙏", label: "dziękuję" },
];

/* Notifications: a few extra, already read items so every settings category has an example. */
const extraNotifications: Notification[] = [
  { id: "n8", actorHandle: "michal-jasinski", text: "zaprasza Cię do kontaktów", time: "wczoraj", sphere: "praca", read: true, href: "/siec" },
  { id: "n9", actorHandle: "zofia-mazur", text: "opublikowała ofertę pracy: Data engineer w Brzask Energia", time: "2 dni", sphere: "praca", read: true, href: "/praca" },
  { id: "n10", actorHandle: "adam-krol", text: "zaprasza Cię do znajomych", time: "3 dni", sphere: "zycie", read: true, href: "/siec" },
];

export const allNotifications: Notification[] = [...notifications, ...extraNotifications];
