"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, Pin } from "lucide-react";
import type { Post, User } from "@/lib/types";
import { CURRENT_YEAR, yearsLabel, type Profile } from "@/lib/profile-data";
import { useMode } from "@/components/mode";
import { PostCard } from "@/components/post/post-card";
import { Panel, PanelHeader } from "@/components/ui/panel";
import {
  AboutBody,
  EducationList,
  ExperienceTimeline,
  LanguagesList,
  LifeBody,
  LifeEventsTimeline,
  PhotosPreview,
  Section,
  SubHeading,
} from "./sections";
import { SkillsList } from "./skills-list";

/** Compact panel with a one-line summary that expands into the full sections. */
function CollapsedSummary({
  id,
  title,
  summary,
  showLabel,
  children,
}: {
  id: string;
  title: string;
  summary: ReactNode;
  showLabel: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  return (
    <Panel aria-labelledby={id}>
      <PanelHeader title={<span id={id}>{title}</span>} />
      <div className="px-4 pb-4">
        <div className="text-sm text-muted">{summary}</div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={regionId}
          onClick={() => setOpen((value) => !value)}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-text underline-offset-2 hover:underline"
        >
          {open ? "Zwiń" : showLabel}
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        <div id={regionId} hidden={!open} className="mt-4 border-t border-line pt-4">
          {children}
        </div>
      </div>
    </Panel>
  );
}

function FeaturedPost({ post }: { post: Post }) {
  return (
    <section aria-labelledby="profil-przypiety">
      <h2 id="profil-przypiety" className="mb-2 flex items-center gap-2 px-1 text-base font-semibold">
        <Pin className="size-4 text-muted" aria-hidden />
        Przypięty post
      </h2>
      <PostCard post={post} />
    </section>
  );
}

export function Overview({
  user,
  profile,
  featured,
  isMe,
  onShowPhotos,
}: {
  user: User;
  profile: Profile;
  featured?: Post;
  isMe: boolean;
  onShowPhotos: () => void;
}) {
  const { mode, shows } = useMode();
  const firstName = user.name.split(" ")[0];
  const featuredPost = featured && shows(featured.sphere) ? <FeaturedPost post={featured} /> : null;

  /* Work sections */
  const about = (
    <Section id="profil-o-mnie" title="O mnie">
      <AboutBody text={profile.about} />
    </Section>
  );
  const experience = (
    <Section id="profil-doswiadczenie" title="Doświadczenie">
      <ExperienceTimeline items={profile.experience} />
    </Section>
  );
  const skills = (
    <Section id="profil-umiejetnosci" title="Umiejętności">
      <SkillsList skills={profile.skills} canEndorse={!isMe} />
    </Section>
  );
  const education = (
    <Section id="profil-wyksztalcenie" title="Wykształcenie">
      <EducationList items={profile.education} />
    </Section>
  );
  const languages = (
    <Section id="profil-jezyki" title="Języki">
      <LanguagesList items={profile.languages} />
    </Section>
  );

  /* Life sections */
  const life = (
    <Section id="profil-zycie" title="Życie prywatne">
      <LifeBody user={user} profile={profile} />
    </Section>
  );
  const events = (
    <Section id="profil-wydarzenia" title="Wydarzenia z życia">
      <LifeEventsTimeline items={profile.lifeEvents} />
    </Section>
  );

  if (mode === "praca") {
    const latest = profile.lifeEvents[0];
    return (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="space-y-5">
          {about}
          {featuredPost}
          {experience}
          {skills}
          {education}
        </div>
        <div className="space-y-5">
          {languages}
          <CollapsedSummary
            id="profil-zycie-skrot"
            title="Życie prywatne w skrócie"
            showLabel="Pokaż życie prywatne"
            summary={
              <ul className="space-y-1">
                <li>
                  Rodzinne miasto: <span className="text-ink">{profile.hometown}</span>
                </li>
                <li>
                  Zainteresowania: <span className="text-ink">{profile.interests.slice(0, 3).join(", ")}</span>
                </li>
                {latest && (
                  <li>
                    Ostatnio: <span className="text-ink">{latest.title}</span> ({latest.year})
                  </li>
                )}
              </ul>
            }
          >
            <LifeBody user={user} profile={profile} />
            <SubHeading>Wydarzenia z życia</SubHeading>
            <LifeEventsTimeline items={profile.lifeEvents} />
          </CollapsedSummary>
        </div>
      </div>
    );
  }

  if (mode === "zycie") {
    const current = profile.experience.find((e) => e.period.to === undefined);
    const firstYear = Math.min(...profile.experience.map((e) => e.period.from));
    const total = yearsLabel(CURRENT_YEAR - firstYear);
    const lifePhotos = profile.photos.filter((p) => p.sphere === "zycie").slice(0, 6);
    return (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="space-y-5">
          {life}
          {lifePhotos.length > 0 && (
            <Section
              id="profil-zdjecia-podglad"
              title="Zdjęcia"
              action={
                <button
                  type="button"
                  onClick={onShowPhotos}
                  className="text-sm font-medium text-accent-text underline-offset-2 hover:underline"
                >
                  Zobacz wszystkie zdjęcia
                </button>
              }
            >
              <PhotosPreview photos={lifePhotos} />
            </Section>
          )}
          {featuredPost}
          {events}
        </div>
        <div className="space-y-5">
          <CollapsedSummary
            id="profil-praca-skrot"
            title="Praca w skrócie"
            showLabel="Pokaż doświadczenie i umiejętności"
            summary={
              <p>
                {current ? (
                  <>
                    <span className="text-ink">
                      {current.role} w {current.company}
                    </span>{" "}
                    od {current.period.from}, {total} doświadczenia
                  </>
                ) : (
                  <>
                    {firstName} jest na początku kariery, {total} doświadczenia
                  </>
                )}
              </p>
            }
          >
            <SubHeading>O mnie</SubHeading>
            <AboutBody text={profile.about} />
            <SubHeading>Doświadczenie</SubHeading>
            <ExperienceTimeline items={profile.experience} level="h4" />
            <SubHeading>Umiejętności</SubHeading>
            <SkillsList skills={profile.skills} canEndorse={!isMe} level="h4" />
            <SubHeading>Wykształcenie</SubHeading>
            <EducationList items={profile.education} level="h4" />
          </CollapsedSummary>
          {languages}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="space-y-5">
        {about}
        {featuredPost}
        {experience}
        {skills}
        {education}
      </div>
      <div className="space-y-5">
        {life}
        {events}
        {languages}
      </div>
    </div>
  );
}
