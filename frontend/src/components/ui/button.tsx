import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export type ButtonVariant =
  /** Ink. One per view or dialog. */
  | "primary"
  /** Outlined, the everyday button. */
  | "quiet"
  /** No outline, for toolbars. */
  | "plain"
  /** Outlined, starts a deletion. */
  | "danger"
  /** Filled, confirms a deletion. */
  | "danger-solid";

interface Look {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  icon?: IconName;
}

export interface ButtonProps extends Look, ComponentProps<"button"> {
  /** Disables the button and shows this text while a request is in flight. */
  pending?: false | string;
}

/** A real <button>, type="button" unless said otherwise. */
export function Button({
  variant = "quiet",
  size = "md",
  icon,
  pending = false,
  type = "button",
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || Boolean(pending)}
      aria-busy={pending ? true : undefined}
      data-size={size}
      className={cn("btn", `btn-${variant}`, className)}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === "lg" ? 20 : 18} />}
      {pending || children}
    </button>
  );
}

export interface ButtonLinkProps extends Look, ComponentProps<typeof Link> {}

/** A link that looks like a button, for navigation. */
export function ButtonLink({ variant = "quiet", size = "md", icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link data-size={size} className={cn("btn", `btn-${variant}`, className)} {...rest}>
      {icon && <Icon name={icon} size={size === "lg" ? 20 : 18} />}
      {children}
    </Link>
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children" | "aria-label"> {
  icon: IconName;
  /** Accessible name, also the tooltip. */
  label: string;
  /** Key that does the same, as aria-keyshortcuts names it: "-", "Space". */
  shortcut?: string;
  /** How the tooltip calls that key, when not the same: "spacja". */
  shortcutName?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  children?: ReactNode;
}

/** Square button with an icon only. Pass `aria-pressed` for toggles. */
export function IconButton({
  icon,
  label,
  shortcut,
  shortcutName = shortcut,
  variant = "plain",
  size = "md",
  type = "button",
  className,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={shortcutName ? `${label} (${shortcutName})` : label}
      data-size={size}
      data-icon-only=""
      className={cn("btn", `btn-${variant}`, className)}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}
