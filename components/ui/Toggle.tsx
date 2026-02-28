import clsx from "clsx";
import type { ComponentProps } from "react";

export function Toggle({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      type="checkbox"
      className={clsx(
        "h-6 w-10 appearance-none rounded-full bg-slate-300 transition after:ml-0.5 after:mt-0.5 after:block after:h-5 after:w-5 after:rounded-full after:bg-white after:transition checked:bg-[color:var(--mint)] checked:after:translate-x-4",
        className
      )}
      {...props}
    />
  );
}
