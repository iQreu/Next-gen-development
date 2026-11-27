import type { Metadata } from "next";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { allNotifications } from "@/lib/messages-data";

export const metadata: Metadata = {
  title: "Powiadomienia",
  description: "Co nowego u znajomych i w Twojej sieci zawodowej.",
};

export default function NotificationsPage() {
  return <NotificationsView initialNotifications={allNotifications} />;
}
