import { posts } from "@/lib/data";
import { Feed } from "@/components/feed/feed";
import { LeftRail } from "@/components/feed/left-rail";
import { RightRail } from "@/components/feed/right-rail";

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">Aktualności</h1>
      <div className="mx-auto grid max-w-[600px] grid-cols-1 items-start gap-5 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <aside aria-label="Twój profil i skróty" className="sticky top-[76px] hidden xl:block">
          <LeftRail />
        </aside>
        <Feed initialPosts={posts} />
        <aside aria-label="Urodziny, oferty i dostępni znajomi" className="sticky top-[76px] hidden lg:block">
          <RightRail />
        </aside>
      </div>
    </>
  );
}
