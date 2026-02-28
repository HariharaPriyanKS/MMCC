import clsx from "clsx";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";

type BaseProps = {
  variant?: "solid" | "outline" | "ghost";
  className?: string;
  children: React.ReactNode;
};

type ButtonProps = BaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: never };
type LinkProps = BaseProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

type Props = ButtonProps | LinkProps;

const base =
  "inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

const variants: Record<NonNullable<BaseProps["variant"]>, string> = {
  solid: "bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-dark)] focus-visible:outline-[color:var(--brand)]",
  outline: "border border-[color:var(--stroke)] bg-white text-[color:var(--ink)] hover:bg-[color:var(--bg-soft)]",
  ghost: "text-[color:var(--ink)] hover:bg-white/80"
};

export function Button({ variant = "solid", className, children, ...rest }: Props) {
  const classes = clsx(base, variants[variant], className);
  if ("href" in rest && rest.href) {
    return (
      <a className={classes} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <button className={classes} {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}>
      {children}
    </button>
  );
}
