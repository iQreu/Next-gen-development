import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getUser, groups } from "@/lib/data";
import { findGroup, getGroupDetails, getGroupPosts } from "@/lib/groups-data";
import { PostCard } from "@/components/post/post-card";
import { GroupEvents } from "@/components/groups/group-events";
import { GroupFeed } from "@/components/groups/group-feed";
import { GroupHeader } from "@/components/groups/group-header";
import { GroupAbout, GroupMembers } from "@/components/groups/group-sidebar";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return groups.map((group) => ({ slug: group.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const group = findGroup(slug);
  if (!group) return { title: "Nie znaleziono grupy" };
  return { title: group.name, description: group.description };
}

export default async function GroupPage({ params }: Props) {
  const { slug } = await params;
  const group = findGroup(slug);
  if (!group) notFound();

  const details = getGroupDetails(slug);
  const groupPosts = getGroupPosts(slug);
  const admin = details.admins[0] ? getUser(details.admins[0]) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/grupy"
        className="inline-flex items-center gap-1 self-start rounded-full py-1 pr-2 text-sm text-muted hover:text-ink"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Wszystkie grupy
      </Link>

      <GroupHeader group={group} memberHandles={details.memberHandles} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <GroupFeed group={group} adminName={admin?.name} postCount={groupPosts.length}>
          {groupPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </GroupFeed>

        <aside aria-label="Informacje o grupie" className="flex flex-col gap-4">
          <GroupAbout group={group} details={details} />
          <GroupEvents group={group} events={details.events} />
          <GroupMembers group={group} details={details} />
        </aside>
      </div>
    </div>
  );
}
