import { Bell, Home, MessageCircle, Users, UsersRound, BriefcaseBusiness } from "lucide-react";
import { conversations, notifications } from "@/lib/data";

const unreadMessages = conversations.reduce((sum, c) => sum + c.unread, 0);
const unreadNotifications = notifications.filter((n) => !n.read).length;

export const navItems = [
  { href: "/", label: "Główna", icon: Home, badge: 0 },
  { href: "/siec", label: "Sieć", icon: Users, badge: 2 },
  { href: "/praca", label: "Praca", icon: BriefcaseBusiness, badge: 0 },
  { href: "/grupy", label: "Grupy", icon: UsersRound, badge: 0 },
  { href: "/wiadomosci", label: "Wiadomości", icon: MessageCircle, badge: unreadMessages },
  { href: "/powiadomienia", label: "Powiadomienia", icon: Bell, badge: unreadNotifications },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
