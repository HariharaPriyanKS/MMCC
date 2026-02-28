"use client";

import { usePathname } from "next/navigation";
import { signOut } from "firebase/auth";
import clsx from "clsx";
import { auth } from "../lib/firebaseClient";
import { useAuth } from "../lib/auth";
import { roleLabels } from "../lib/roles";
import { Button } from "./ui/Button";

type Props = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

const navItems = [
  { href: "/", label: "Home" },
  { href: "/citizen", label: "Citizen" },
  { href: "/worker", label: "Worker" },
  { href: "/officer", label: "Officer" },
  { href: "/public", label: "Public" }
];

export function AppShell({ title, subtitle, children }: Props) {
  const pathname = usePathname();
  const { user, role } = useAuth();

  return (
    <main className="shell space-y-5">
      <section className="panel">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--ink-soft)]">Madurai Clean City</p>
            <h1 className="section-title">{title}</h1>
            <p className="section-subtitle">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <span className="rounded-full border border-[color:var(--stroke)] bg-white/80 px-3 py-1 text-xs">
                  {role ? roleLabels[role] : "Signed in"}
                </span>
                <Button variant="outline" onClick={() => signOut(auth)}>
                  Sign out
                </Button>
              </>
            ) : (
              <Button href="/login">Sign in</Button>
            )}
          </div>
        </div>
        <nav className="mt-5 flex flex-wrap gap-2">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={clsx(
                "rounded-full px-3 py-1 text-sm font-medium transition",
                pathname === item.href
                  ? "bg-[color:var(--ink)] text-white"
                  : "border border-[color:var(--stroke)] bg-white/80 hover:bg-white"
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </section>
      {children}
    </main>
  );
}
