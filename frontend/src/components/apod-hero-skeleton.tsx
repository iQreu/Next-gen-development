/** Placeholder with the hero's proportions, shown while its code and data load. */
export function ApodHeroSkeleton() {
  return (
    <div role="status" aria-label="Wczytywanie zdjęcia dnia" className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="skeleton aspect-[4/3] rounded-[2px] lg:col-span-7" />
      <div className="space-y-4 lg:col-span-5 lg:pb-2">
        <div className="skeleton h-3 w-48 rounded-[1px]" />
        <div className="skeleton h-12 w-11/12 rounded-[2px]" />
        <div className="skeleton h-12 w-2/3 rounded-[2px]" />
        <div className="skeleton mt-6 h-3 w-full rounded-[1px]" />
        <div className="skeleton h-3 w-full rounded-[1px]" />
        <div className="skeleton h-3 w-4/5 rounded-[1px]" />
      </div>
    </div>
  );
}
