import clsx from "clsx";
import type { ComponentProps } from "react";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={clsx(
        "w-full rounded-xl border border-[color:var(--stroke)] bg-white/90 px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-[color:var(--brand)]",
        className
      )}
      {...props}
    />
  );
}
