import type { ComponentProps, ElementType, ReactNode } from "react";

type PanelProps<T extends ElementType> = {
  as?: T;
  children: ReactNode;
  className?: string;
} & Omit<ComponentProps<T>, "as" | "children" | "className">;

/**
 * Base surface: flat, bordered, no drop shadow.
 * Shadows are reserved for floating layers (menus, popovers: `shadow-float`).
 */
export function Panel<T extends ElementType = "section">({
  as,
  children,
  className = "",
  ...props
}: PanelProps<T>) {
  const Tag = (as ?? "section") as ElementType;
  return (
    <Tag
      className={`rounded-panel border border-line bg-surface ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** Panel heading row with optional trailing action. */
export function PanelHeader({
  title,
  action,
  className = "",
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 pt-4 pb-2 ${className}`}>
      <h2 className="text-base font-semibold">{title}</h2>
      {action}
    </div>
  );
}
