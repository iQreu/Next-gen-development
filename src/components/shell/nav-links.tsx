"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, navItems } from "./nav-items";

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="absolute -top-1 left-1/2 ml-1 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold text-white">
      {count}
    </span>
  );
}

/** Desktop top-bar navigation: icon over label, active item underlined in the accent. */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex items-stretch">
      {navItems.map(({ href, label, icon: Icon, badge }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 px-3 text-[11px] transition-colors xl:min-w-[76px] ${
                active ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              <span className="relative">
                <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                <Badge count={badge} />
              </span>
              <span className="hidden xl:block">{label}</span>
              <span className="sr-only xl:hidden">{label}</span>
              {active && (
                <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-accent" />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Mobile bottom tab bar. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <ul className="grid grid-cols-6">
      {navItems.map(({ href, label, icon: Icon, badge }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-14 flex-col items-center justify-center ${
                active ? "text-accent-text" : "text-muted"
              }`}
            >
              <span className="relative">
                <Icon className="size-6" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                <Badge count={badge} />
              </span>
              <span className="sr-only">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
