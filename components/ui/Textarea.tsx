import clsx from "clsx";
import type { ComponentProps } from "react";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={clsx(
        "w-full rounded-xl border border-[color:var(--stroke)] bg-white/90 px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-[color:var(--brand)]",
        className
      )}
      {...props}
    />
  );
}
