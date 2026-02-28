import clsx from "clsx";
import type { ComponentProps } from "react";

type Tone = "accent" | "neutral" | "success" | "warning";

const tones: Record<Tone, string> = {
  accent: "bg-orange-100 text-orange-800",
  neutral: "bg-slate-100 text-slate-700",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800"
};

export function Badge({ className, tone = "neutral", ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={clsx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone], className)}
      {...props}
    />
  );
}
