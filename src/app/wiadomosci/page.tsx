import type { Metadata } from "next";
import { Inbox } from "@/components/messages/inbox";
import { inboxConversations } from "@/lib/messages-data";

export const metadata: Metadata = {
  title: "Wiadomości",
  description: "Rozmowy ze znajomymi i kontaktami zawodowymi w jednej skrzynce.",
};

export default function MessagesPage() {
  return <Inbox initialConversations={inboxConversations} />;
}
