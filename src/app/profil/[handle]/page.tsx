import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ME, users } from "@/lib/data";
import { findUser, getMutualPeople, getPeople, getProfile, getProfilePosts } from "@/lib/profile-data";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ProfileTabs } from "@/components/profile/profile-tabs";

/** Route props; `params` is a Promise in Next.js 16. */
type ProfileParams = { params: Promise<{ handle: string }> };

export function generateStaticParams() {
  return users.map((user) => ({ handle: user.handle }));
}

export async function generateMetadata({ params }: ProfileParams): Promise<Metadata> {
  const { handle } = await params;
  const user = findUser(handle);
  if (!user) return { title: "Nie znaleziono profilu" };
  return {
    title: user.name,
    description: `${user.headline}. ${user.city}.`,
  };
}

export default async function ProfilePage({ params }: ProfileParams) {
  const { handle } = await params;
  const user = findUser(handle);
  if (!user) notFound();

  const isMe = user.handle === ME;
  const profile = getProfile(user);
  const posts = getProfilePosts(user.handle, profile.featuredPostId);
  const { friends, contacts } = getPeople(user);
  const mutual = getMutualPeople(user);

  return (
    // Keyed by handle so client state (ties, tabs, endorsements) resets between profiles.
    <div key={user.handle} className="mx-auto max-w-[1080px]">
      <ProfileHeader user={user} profile={profile} isMe={isMe} mutual={mutual} />
      <ProfileTabs
        user={user}
        profile={profile}
        posts={posts}
        friends={friends}
        contacts={contacts}
        isMe={isMe}
      />
    </div>
  );
}
