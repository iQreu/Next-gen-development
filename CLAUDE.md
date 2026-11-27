# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Kinnect** is a frontend-only portfolio project: an original social network that blends "life" social patterns (friends, stories, reactions, groups, chat, birthdays) with "work" networking patterns (headline, experience, skills and endorsements, connections, jobs). The UI is in Polish. There is no backend; all data is static mock data and all interaction is client-side state.

It is not a clone. Do not use Facebook or LinkedIn names, logos, their blue, or copy their layouts.

## Commands

```bash
npm run dev        # dev server (Turbopack)
npm run build      # production build; also type-checks and prerenders every route
npm run start      # serve the production build
npm run lint       # eslint (flat config, eslint-config-next + react-hooks rules)
npx tsc --noEmit   # type-check only
npx eslint <path>  # lint a subset
```

There is no test suite. Verify changes with `tsc`, `eslint` and `npm run build`. The build is the real check for Cache Components prerender errors.

## Next.js 16: read the bundled docs first

`AGENTS.md` applies: this Next.js version has breaking changes compared with older versions. Before using an API, read the matching guide in `node_modules/next/dist/docs/`.

`next.config.ts` enables `cacheComponents`, `partialPrefetching` and `reactCompiler`. In practice:
- `params` and `searchParams` are Promises.
- Dynamic routes (`/profil/[handle]`, `/grupy/[slug]`) use `generateStaticParams` and `notFound()`. Without it, param access must be wrapped in `<Suspense>`.
- `usePathname` and `useSearchParams` in client components may need a `<Suspense>` boundary. The nav links in `components/shell/top-nav.tsx` are wrapped for this reason. Prefer local state to search params.
- The React Compiler is on, and eslint enforces `react-hooks` rules such as no synchronous `setState` inside `useEffect`. Use `useSyncExternalStore` for external or persisted state; `components/mode.tsx` shows the pattern.
- `PageProps<'/route'>` and `LayoutProps<'/route'>` are global types generated at build time. New routes fail `tsc` until `next build` or `next typegen` has run. Typing `params` explicitly is fine.
- Remote images are allowed only from `picsum.photos` and `fastly.picsum.photos` (`images.remotePatterns`).

## Architecture

### The sphere/mode system (core concept)
- Every piece of content has a `Sphere`: `"praca"` (work, teal) or `"zycie"` (life, saffron).
- People are tied to the user by a `Relation`: `znajomy` (friend), `kontakt` (connection), `oba` (both) or `brak` (none). These types live in `src/lib/types.ts`.
- `ModeProvider` (`src/components/mode.tsx`) holds the global `Mode` (`praca`, `wszystko` or `zycie`). It persists the mode to localStorage through `useSyncExternalStore` and renders a wrapper with `data-mode`.
- `useMode()` returns `{ mode, setMode, shows(sphere) }`. Every view filters or reorders its content with it.
- `globals.css` remaps the `--accent*` tokens per `[data-mode]`, so anything styled with `bg-accent`, `text-accent-text` and similar follows the mode automatically. `--accent` is a registered `@property`, so mode changes animate.

### Design tokens
- `src/app/globals.css` defines the CSS variables, with light and dark values through `prefers-color-scheme`. `@theme inline` maps them to Tailwind utilities:
  - surfaces: `paper`, `surface`, `surface-2`, `ink`, `muted`, `line`
  - spheres: `work*`, `life*`
  - mode accent: `accent*`
  - radii: `rounded-panel`, `rounded-control`
  - floating layers only: `shadow-float`
- Use tokens, not hex colours, so dark mode keeps working.
- Fonts come from `next/font` in `src/app/layout.tsx`. `font-display` is Bricolage Grotesque for headings; the body font is Schibsted Grotesk.
- House style:
  - Panels are flat with a border; shadows only on menus, popovers and dialogs.
  - No ALL CAPS labels, no middle-dot "A · B" meta strings, no "→" on links.
  - Motion only in response to user actions.
- Avatars are initials tinted by `hue` through the `.avatar-tint` class. There are no profile photos.

### Data layer
- `src/lib/data.ts` holds the core mock data: `users`, `posts`, `stories`, `jobs`, `groups`, `conversations`, `notifications`, `invitations`. It also exports `getUser(handle)` and `me`; the demo user is `ME = "marta-kowalczyk"`.
- Feature-specific data lives in sibling modules that import from `data.ts`: `profile-data.ts`, `groups-data.ts`, `jobs-data.ts`, `messages-data.ts`. Put new feature data there, not in `data.ts`.
- The nav badge counts in `components/shell/nav-items.ts` are computed from `data.ts`. They do not reflect client-side read state.

### Routes and components
- Each route in `src/app/<route>/page.tsx` is a thin server component. It passes data to a client view in `src/components/<area>/`.
- Routes: `/` feed, `/profil/[handle]`, `/siec`, `/grupy`, `/grupy/[slug]`, `/praca`, `/wiadomosci`, `/powiadomienia`.
- `src/app/layout.tsx` wraps every page in `ModeProvider`, `TopNav` (with a mobile bottom tab bar) and a `max-w-[1240px]` `<main>`.
- Shared primitives are in `src/components/ui/`: `Avatar`, `Button`, `ButtonLink`, `buttonClass`, `Panel`, `PanelHeader`, `SphereTag`, `Logo`.
- `src/components/post/post-card.tsx` (`<PostCard post={post} />`) is shared by the feed, profile and group pages. It is a client component and must stay import-safe from client components.
- State is per page and resets on navigation. The one exception is `components/groups/membership.ts`, a module-level store that keeps group membership consistent between `/grupy`, `/grupy/[slug]` and `/siec`.
- Several areas have their own popover menu or modal implementation: `post/popover-menu.tsx`, `notifications/menu.tsx`, `profile/menu-button.tsx`, `jobs/modal.tsx`, `feed/modal.tsx`. Reuse one of them rather than adding another. Consolidating them into `components/ui` is a known cleanup.
- Polish copy: plural forms and gender guesses from first names are handled in per-area helpers, such as `post/format.ts`, `jobs/format.ts` and `profile-data.ts`. `User` has no gender field.
